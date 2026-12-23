import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const appDataDir = process.env.APPDATA ?? path.join(os.homedir(), "AppData", "Roaming");
const defaultComMojang = path.join(
  appDataDir,
  "Minecraft Bedrock",
  "Users",
  "Shared",
  "games",
  "com.mojang"
);
const comMojangDir = process.env.MC_COM_MOJANG ?? defaultComMojang;

const targets = [
  {
    label: "Behavior Pack (BP)",
    src: path.join(projectRoot, "BP"),
    dest: path.join(comMojangDir, "development_behavior_packs", "virtual_container_ui_bp"),
  },
  {
    label: "Resource Pack (RP)",
    src: path.join(projectRoot, "RP"),
    dest: path.join(comMojangDir, "development_resource_packs", "virtual_container_ui_rp"),
  },
];

for (const target of targets) {
  if (!existsSync(target.src)) {
    throw new Error(`コピー元が見つかりません (${target.label}): ${target.src}`);
  }

  const parentDir = path.dirname(target.dest);
  if (!existsSync(parentDir)) {
    mkdirSync(parentDir, { recursive: true });
  }

  if (existsSync(target.dest)) {
    rmSync(target.dest, { recursive: true, force: true });
  }

  cpSync(target.src, target.dest, { recursive: true });
  console.log(`[deploy] ${target.label} をコピーしました: ${target.dest}`);
}
