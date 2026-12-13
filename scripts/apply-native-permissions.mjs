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

  const whenInUseKey = "<key>NSLocationWhenInUseUsageDescription</key>";
  const alwaysAndWhenInUseKey =
    "<key>NSLocationAlwaysAndWhenInUseUsageDescription</key>";
  const alwaysKey = "<key>NSLocationAlwaysUsageDescription</key>";
  const uiBackgroundModesKey = "<key>UIBackgroundModes</key>";

  const hasWhenInUse = content.includes(whenInUseKey);
  const hasAlwaysAndWhenInUse = content.includes(alwaysAndWhenInUseKey);
  const hasAlways = content.includes(alwaysKey);
  const hasBackgroundModes = content.includes("<string>location</string>");

  if (
    hasWhenInUse &&
    hasAlwaysAndWhenInUse &&
    hasAlways &&
    hasBackgroundModes
  ) {
    console.log("[permissions] iOS: permisos de ubicacion ya presentes.");
    return;
  }

  const anchor = "<key>UILaunchStoryboardName</key>";
  const toInsert = [
    hasWhenInUse
      ? ""
      : [
          "\t<key>NSLocationWhenInUseUsageDescription</key>",
          "\t<string>Delivery GO Repartidor usa tu ubicacion para asignarte pedidos cercanos y mostrar tu posicion en tiempo real.</string>",
        ].join("\n"),
    hasAlwaysAndWhenInUse
      ? ""
      : [
          "\t<key>NSLocationAlwaysAndWhenInUseUsageDescription</key>",
          "\t<string>Delivery GO Repartidor usa tu ubicacion para mejorar el seguimiento de rutas y entregas en curso.</string>",
        ].join("\n"),
    hasAlways
      ? ""
      : [
          "\t<key>NSLocationAlwaysUsageDescription</key>",
          "\t<string>Delivery GO Repartidor necesita tu ubicacion en segundo plano para mantener el tracking activo durante la entrega.</string>",
        ].join("\n"),
    hasBackgroundModes
      ? ""
      : [
          "\t<key>UIBackgroundModes</key>",
          "\t<array>",
          "\t\t<string>location</string>",
          "\t</array>",
        ].join("\n"),
  ]
    .filter(Boolean)
    .join("\n");

  content = content.replace(anchor, `${toInsert}\n\t${anchor}`);
  fs.writeFileSync(iosInfoPlistPath, content, "utf8");
  console.log("[permissions] iOS: permisos de ubicacion aplicados.");
}

ensureAndroidPermissions();
ensureIosPermissions();
