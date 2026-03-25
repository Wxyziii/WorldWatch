import { existsSync, renameSync, rmSync, readdirSync } from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const nextDir = path.join(rootDir, ".next");

if (existsSync(nextDir)) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const rotated = path.join(rootDir, `.next-stale-${stamp}`);
  try {
    renameSync(nextDir, rotated);
  } catch {
    rmSync(nextDir, { recursive: true, force: true });
  }
}

const staleDirs = readdirSync(rootDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name.startsWith(".next-stale-"))
  .map((entry) => entry.name)
  .sort()
  .reverse();

for (const staleDir of staleDirs.slice(3)) {
  rmSync(path.join(rootDir, staleDir), { recursive: true, force: true });
}
