import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { dbPool } from "../config/database";
import { config } from "../config/config";
import { ConflictError, UnauthorizedError } from "../errors/appError";
import type { AuthUser, TokenPair, TokenPayload, UserRole } from "../types/auth.types";

interface DbUserRow {
  id: string;
  email: string;
  username: string | null;
  role: UserRole;
  status: "active" | "suspended" | "deleted";
  passwordHash: string;
}

interface RefreshTokenRow {
  id: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

interface AuthContextMeta {
  ipAddress?: string;
  userAgent?: string;
}

export class AuthService {
  private readonly jwtSecret: string;
  private readonly jwtRefreshSecret: string;
  private readonly accessTokenExpiresInMinutes: number;
  private readonly refreshTokenExpiresInDays: number;

  constructor() {
    this.jwtSecret = config.auth.jwtSecret;
    this.jwtRefreshSecret = config.auth.jwtRefreshSecret;
    this.accessTokenExpiresInMinutes = config.auth.accessTokenExpiresInMinutes;
    this.refreshTokenExpiresInDays = config.auth.refreshTokenExpiresInDays;
  }

  async register(email: string, username: string | null, password: string, meta: AuthContextMeta = {}): Promise<{
    user: AuthUser;
    tokens: TokenPair;
  }> {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username?.trim() || null;

    const existing = await this.findUserByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError("Email is already registered");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    let created: DbUserRow;
    try {
      const result = await dbPool.query<DbUserRow>(
        `
        INSERT INTO users (email, username, password_hash, role, status)
        VALUES ($1, $2, $3, 'user', 'active')
        RETURNING
          id,
          email,
          username,
          role,
          status,
          password_hash AS "passwordHash"
        `,
        [normalizedEmail, normalizedUsername, passwordHash],
      );
      created = result.rows[0];
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictError("Email or username already exists");
      }
      throw error;
    }

    const tokens = await this.generateAndStoreTokens(created, meta);
    return { user: this.toAuthUser(created), tokens };
  }

  async login(email: string, password: string, meta: AuthContextMeta = {}): Promise<{
    user: AuthUser;
    tokens: TokenPair;
  }> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.findUserByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedError("Invalid credentials");
    }
    if (user.status !== "active") {
      throw new UnauthorizedError("Account is not active");
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      await dbPool.query("UPDATE users SET failed_login_attempts = failed_login_attempts + 1 WHERE id = $1", [user.id]);
      throw new UnauthorizedError("Invalid credentials");
    }

    await dbPool.query(
      `
      UPDATE users
      SET failed_login_attempts = 0,
          locked_until = NULL,
          last_login_at = NOW(),
          last_login_ip = $2::inet,
          updated_at = NOW()
      WHERE id = $1
      `,
      [user.id, meta.ipAddress ?? null],
    );

    const tokens = await this.generateAndStoreTokens(user, meta);
    return { user: this.toAuthUser(user), tokens };
  }

  async refresh(refreshToken: string, meta: AuthContextMeta = {}): Promise<{ user: AuthUser; tokens: TokenPair }> {
    const payload = this.verifyRefreshToken(refreshToken);
    const tokenHash = this.hashRefreshToken(refreshToken);

    const tokenResult = await dbPool.query<RefreshTokenRow>(
      `
      SELECT id, user_id AS "userId", expires_at AS "expiresAt", revoked_at AS "revokedAt"
      FROM refresh_tokens
      WHERE token_hash = $1
        AND user_id = $2
        AND revoked_at IS NULL
        AND expires_at > NOW()
      LIMIT 1
      `,
      [tokenHash, payload.userId],
    );

    const tokenRow = tokenResult.rows[0];
    if (!tokenRow) {
      throw new UnauthorizedError("Invalid refresh token");
    }

    const user = await this.findUserById(payload.userId);
    if (!user || user.status !== "active") {
      throw new UnauthorizedError("User not available");
    }

    await dbPool.query("UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1", [tokenRow.id]);
    const tokens = await this.generateAndStoreTokens(user, meta);
    return { user: this.toAuthUser(user), tokens };
  }

  async getUserById(userId: string): Promise<AuthUser | null> {
    const user = await this.findUserById(userId);
    return user ? this.toAuthUser(user) : null;
  }

  verifyAccessToken(token: string): TokenPayload {
    try {
      const payload = jwt.verify(token, this.jwtSecret) as Partial<TokenPayload>;
      if (!payload.userId || !payload.email || !payload.role) {
        throw new UnauthorizedError("Invalid token payload");
      }
      return {
        userId: payload.userId,
        email: payload.email,
        role: payload.role,
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError("Invalid or expired access token");
    }
  }

  private verifyRefreshToken(token: string): { userId: string } {
    try {
      const payload = jwt.verify(token, this.jwtRefreshSecret) as { userId?: string };
      if (!payload.userId) {
        throw new UnauthorizedError("Invalid refresh token payload");
      }
      return { userId: payload.userId };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError("Invalid or expired refresh token");
    }
  }

  private async generateAndStoreTokens(user: DbUserRow, meta: AuthContextMeta): Promise<TokenPair> {
    const accessToken = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      this.jwtSecret,
      { expiresIn: `${this.accessTokenExpiresInMinutes}m` },
    );
    const refreshToken = jwt.sign({ userId: user.id }, this.jwtRefreshSecret, {
      expiresIn: `${this.refreshTokenExpiresInDays}d`,
    });
    const refreshTokenHash = this.hashRefreshToken(refreshToken);

    await dbPool.query(
      `
      INSERT INTO refresh_tokens (user_id, token_hash, device_info, ip_address, expires_at)
      VALUES (
        $1,
        $2,
        $3,
        $4::inet,
        NOW() + ($5 * INTERVAL '1 day')
      )
      `,
      [user.id, refreshTokenHash, meta.userAgent ?? null, meta.ipAddress ?? null, this.refreshTokenExpiresInDays],
    );

    return {
      accessToken,
      refreshToken,
      expiresInSeconds: this.accessTokenExpiresInMinutes * 60,
    };
  }

  private hashRefreshToken(refreshToken: string): string {
    return createHash("sha256").update(refreshToken).digest("hex");
  }

  private async findUserByEmail(email: string): Promise<DbUserRow | null> {
    const result = await dbPool.query<DbUserRow>(
      `
      SELECT
        id,
        email,
        username,
        role,
        status,
        password_hash AS "passwordHash"
      FROM users
      WHERE email = $1
      LIMIT 1
      `,
      [email],
    );
    return result.rows[0] ?? null;
  }

  private async findUserById(userId: string): Promise<DbUserRow | null> {
    const result = await dbPool.query<DbUserRow>(
      `
      SELECT
        id,
        email,
        username,
        role,
        status,
        password_hash AS "passwordHash"
      FROM users
      WHERE id = $1
      LIMIT 1
      `,
      [userId],
    );
    return result.rows[0] ?? null;
  }

  private toAuthUser(user: DbUserRow): AuthUser {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      status: user.status,
    };
  }

  private isUniqueViolation(error: unknown): boolean {
    return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "23505";
  }
}

