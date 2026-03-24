import { cpSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const source = join(process.cwd(), "node_modules", "cesium", "Build", "Cesium");
const destination = join(process.cwd(), "public", "cesium");

if (!existsSync(source)) {
  console.warn("[copy:cesium] Cesium source directory not found.");
  process.exit(0);
}

mkdirSync(destination, { recursive: true });
cpSync(source, destination, { recursive: true, force: true });
console.log(`[copy:cesium] Copied assets to ${destination}`);

