const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const javaDest = path.join(root, "android", "app", "src", "main", "java", "com", "previslampu", "pro");
const manifestPath = path.join(root, "android", "app", "src", "main", "AndroidManifest.xml");
const stringsPath = path.join(root, "android", "app", "src", "main", "res", "values", "strings.xml");
const appGradlePath = path.join(root, "android", "app", "build.gradle");
const pkgPath = path.join(root, "package.json");
const keystoreSrc = path.join(root, "scripts", "zaskia3d-stable.jks");
const keystoreDest = path.join(root, "android", "app", "zaskia3d-stable.jks");

fs.mkdirSync(javaDest, { recursive: true });
for (const fname of ["ArtNetForegroundService.java", "ArtNetPlugin.java", "MainActivity.java"]) {
  fs.copyFileSync(
    path.join(root, "android-overlay", fname),
    path.join(javaDest, fname)
  );
}
console.log("Copied ArtNetForegroundService.java, ArtNetPlugin.java & MainActivity.java to", javaDest);

let manifest = fs.readFileSync(manifestPath, "utf8");
const perms = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.ACCESS_WIFI_STATE',
  'android.permission.CHANGE_WIFI_MULTICAST_STATE',
  'android.permission.WAKE_LOCK',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_DATA_SYNC',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS'
];

for (const p of perms) {
  if (!manifest.includes(`"${p}"`)) {
    manifest = manifest.replace(
      "<application",
      `    <uses-permission android:name="${p}" />\n\n    <application`
    );
  }
}

// Legacy storage permissions for Android <= 9 (Android 10+ uses MediaStore Scoped Storage)
if (!manifest.includes('"android.permission.WRITE_EXTERNAL_STORAGE"')) {
  manifest = manifest.replace(
    "<application",
    '    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />\n\n    <application'
  );
}
if (!manifest.includes('"android.permission.READ_EXTERNAL_STORAGE"')) {
  manifest = manifest.replace(
    "<application",
    '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n\n    <application'
  );
}

if (!manifest.includes("android:usesCleartextTraffic")) {
  manifest = manifest.replace(
    "<application",
    '<application android:usesCleartextTraffic="true"'
  );
}

// Register ArtNetForegroundService for uninterrupted background DMX output
if (!manifest.includes("ArtNetForegroundService")) {
  const svcTag =
    '        <service\n' +
    '            android:name="com.previslampu.pro.ArtNetForegroundService"\n' +
    '            android:enabled="true"\n' +
    '            android:exported="false"\n' +
    '            android:foregroundServiceType="dataSync" />\n    </application>';
  manifest = manifest.replace("</application>", svcTag);
}

fs.writeFileSync(manifestPath, manifest, "utf8");
console.log("Patched AndroidManifest.xml with Background Art-Net Service, Wi-Fi, Mic & Storage permissions.");

// Ensure Android app label is Zaskia3D
if (fs.existsSync(stringsPath)) {
  let strXml = fs.readFileSync(stringsPath, "utf8");
  strXml = strXml.replace(/<string name="app_name">[^<]*<\/string>/, '<string name="app_name">Zaskia3D</string>');
  strXml = strXml.replace(/<string name="title_activity_main">[^<]*<\/string>/, '<string name="title_activity_main">Zaskia3D</string>');
  fs.writeFileSync(stringsPath, strXml, "utf8");
  console.log("Updated strings.xml app_name -> Zaskia3D");
}

// Sync versionName & versionCode from package.json + apply stable signing keystore
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, "utf8");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  const versionName = String(pkg.version || "1.0.0").trim();
  const parts = versionName.split(".").map((n) => parseInt(n, 10) || 0);
  const major = parts[0] || 0;
  const minor = parts[1] || 0;
  const patch = parts[2] || 0;
  const versionCode = Math.max(1, major * 10000 + minor * 100 + patch);

  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`);

  if (fs.existsSync(keystoreSrc)) {
    fs.copyFileSync(keystoreSrc, keystoreDest);
    if (!gradle.includes("signingConfigs")) {
      const signingBlock =
        '    signingConfigs {\n' +
        '        zaskiaStable {\n' +
        '            storeFile file("zaskia3d-stable.jks")\n' +
        '            storePassword "zaskia3d_keypass"\n' +
        '            keyAlias "zaskia3d"\n' +
        '            keyPassword "zaskia3d_keypass"\n' +
        '        }\n' +
        '    }\n' +
        '    buildTypes {';
      gradle = gradle.replace(/buildTypes\s*\{/, signingBlock);
    }
    if (!gradle.includes("signingConfigs.zaskiaStable")) {
      if (/debug\s*\{/.test(gradle)) {
        gradle = gradle.replace(/debug\s*\{/, 'debug {\n            signingConfig signingConfigs.zaskiaStable');
      } else {
        gradle = gradle.replace(
          /buildTypes\s*\{/,
          'buildTypes {\n        debug {\n            signingConfig signingConfigs.zaskiaStable\n        }'
        );
      }
    }
    console.log("Applied stable keystore signing (zaskia3d-stable.jks) to debug build.");
  }

  fs.writeFileSync(appGradlePath, gradle, "utf8");
  console.log(`Updated android/app/build.gradle -> versionName "${versionName}", versionCode ${versionCode}`);
}
