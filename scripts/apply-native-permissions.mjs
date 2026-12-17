import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const androidManifestPath = path.join(
  root,
  "android",
  "app",
  "src",
  "main",
  "AndroidManifest.xml"
);
const iosInfoPlistPath = path.join(root, "ios", "App", "App", "Info.plist");

function ensureAndroidPermissions() {
  if (!fs.existsSync(androidManifestPath)) {
    console.warn(
      "[permissions] AndroidManifest.xml no encontrado, se omite Android."
    );
    return;
  }

  let content = fs.readFileSync(androidManifestPath, "utf8");

  const requiredPermissions = [
    '<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />',
    '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />',
  ];

  const missing = requiredPermissions.filter((perm) => !content.includes(perm));

  if (missing.length === 0) {
    console.log("[permissions] Android: permisos de ubicacion ya presentes.");
    return;
  }

  const insertAt = "</manifest>";
  const insertion = `\n    ${missing.join("\n    ")}\n`;
  content = content.replace(insertAt, `${insertion}${insertAt}`);

  fs.writeFileSync(androidManifestPath, content, "utf8");
  console.log("[permissions] Android: permisos de ubicacion aplicados.");
}

function ensureIosPermissions() {
  if (!fs.existsSync(iosInfoPlistPath)) {
    console.warn("[permissions] Info.plist no encontrado, se omite iOS.");
    return;
  }

  let content = fs.readFileSync(iosInfoPlistPath, "utf8");

  const entries = [
    {
      key: "<key>NSLocationWhenInUseUsageDescription</key>",
      block: [
        "\t<key>NSLocationWhenInUseUsageDescription</key>",
        "\t<string>MOVEX usa tu ubicación mientras utilizas la app para mostrar tu posición en el mapa, calcular rutas y conectar servicios cercanos.</string>",
      ].join("\n"),
    },
    {
      key: "<key>NSCameraUsageDescription</key>",
      block: [
        "\t<key>NSCameraUsageDescription</key>",
        "\t<string>MOVEX usa la cámara para que puedas tomar fotos de tus documentos o comprobantes de pago.</string>",
      ].join("\n"),
    },
    {
      key: "<key>NSPhotoLibraryUsageDescription</key>",
      block: [
        "\t<key>NSPhotoLibraryUsageDescription</key>",
        "\t<string>MOVEX accede a tu galería para que puedas adjuntar documentos de verificación o comprobantes de pago.</string>",
      ].join("\n"),
    },
    {
      key: "<key>ITSAppUsesNonExemptEncryption</key>",
      block: [
        "\t<key>ITSAppUsesNonExemptEncryption</key>",
        "\t<false/>",
      ].join("\n"),
    },
  ];

  const blocksToInsert = entries
    .filter((entry) => !content.includes(entry.key))
    .map((entry) => entry.block);

  if (blocksToInsert.length === 0) {
    console.log("[permissions] iOS: claves MOVEX en Info.plist ya presentes.");
    return;
  }

  const insertion = blocksToInsert.join("\n");
  const anchor = "<key>UILaunchStoryboardName</key>";

  if (content.includes(anchor)) {
    content = content.replace(anchor, `${insertion}\n\t${anchor}`);
  } else {
    const dictCloseMatch = content.match(/\n?<\/dict>\s*<\/plist>/);
    if (!dictCloseMatch || dictCloseMatch.index === undefined) {
      throw new Error(
        "[permissions] No se encontro bloque <dict>...</dict> en Info.plist."
      );
    }
    const idx = dictCloseMatch.index;
    content = `${content.slice(0, idx)}\n${insertion}${content.slice(idx)}`;
  }

  fs.writeFileSync(iosInfoPlistPath, content, "utf8");
  console.log("[permissions] iOS: permisos y configuracion MOVEX aplicados.");
}

ensureAndroidPermissions();
ensureIosPermissions();
