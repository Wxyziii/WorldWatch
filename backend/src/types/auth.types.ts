export type UserRole = "admin" | "moderator" | "user" | "guest";

export interface AuthUser {
  id: string;
  email: string;
  username: string | null;
  role: UserRole;
  status: "active" | "suspended" | "deleted";
}

export interface TokenPayload {
  userId: string;
  email: string;
  role: UserRole;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}

export interface AuthContext {
  userId: string;
  email: string;
  role: UserRole;
}

