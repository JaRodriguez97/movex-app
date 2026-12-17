import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const root = process.cwd();
const noOpen = process.argv.includes("--no-open");
const isWin = process.platform === "win32";
const npxCmd = isWin ? "npx.cmd" : "npx";
const nodeCmd = process.execPath;

function run(cmd, args, label, useShell = isWin) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      shell: useShell,
    });

    child.stdout.on("data", (chunk) => {
      process.stdout.write(`[${label}] ${chunk}`);
    });
    child.stderr.on("data", (chunk) => {
      process.stderr.write(`[${label}] ${chunk}`);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`[${label}] fallo con codigo de salida ${code}`));
      }
    });
  });
}

async function ensurePlatforms() {
  const hasAndroid = fs.existsSync(path.join(root, "android"));
  const hasIos = fs.existsSync(path.join(root, "ios"));

  if (!hasAndroid) {
    console.log("[dev-native] Agregando plataforma Android...");
    await run(npxCmd, ["cap", "add", "android"], "android:add");
    await run(npxCmd, ["capacitor-assets", "generate", "--android"], "android:assets");
  }

  if (!hasIos) {
    console.log("[dev-native] Agregando plataforma iOS (SPM)...");
    try {
      await run(npxCmd, ["cap", "add", "ios", "--packagemanager", "SPM"], "ios:add");
    } catch (err) {
      // En Capacitor 7, el primer `cap add ios --packagemanager SPM` puede intentar
      // `pod install` antes de detectar `CapApp-SPM`; `cap sync ios` lo completa.
      if (!fs.existsSync(path.join(root, "ios", "App", "CapApp-SPM"))) {
        throw err;
      }
      console.log("[dev-native] CapApp-SPM creado; completando con cap sync ios...");
    }
    await run(npxCmd, ["capacitor-assets", "generate", "--ios"], "ios:assets");
  }
}

async function main() {
  await ensurePlatforms();

  console.log("[dev-native] Aplicando permisos nativos MOVEX...");
  await run(nodeCmd, ["scripts/apply-native-permissions.mjs"], "permissions", false);

  console.log("[dev-native] Sincronizando Android e iOS en paralelo...");
  await Promise.all([
    run(npxCmd, ["cap", "sync", "android"], "sync:android"),
    run(npxCmd, ["cap", "sync", "ios"], "sync:ios"),
  ]);

  if (!noOpen) {
    console.log("[dev-native] Abriendo proyecto nativo Android...");
    await run(npxCmd, ["cap", "open", "android"], "open:android");
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
