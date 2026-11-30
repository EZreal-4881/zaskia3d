const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const javaDest = path.join(root, "android", "app", "src", "main", "java", "com", "previslampu", "pro");
const manifestPath = path.join(root, "android", "app", "src", "main", "AndroidManifest.xml");

fs.mkdirSync(javaDest, { recursive: true });
fs.copyFileSync(
  path.join(root, "android-overlay", "ArtNetPlugin.java"),
  path.join(javaDest, "ArtNetPlugin.java")
);
fs.copyFileSync(
  path.join(root, "android-overlay", "MainActivity.java"),
  path.join(javaDest, "MainActivity.java")
);
console.log("Copied ArtNetPlugin.java & MainActivity.java to", javaDest);

let manifest = fs.readFileSync(manifestPath, "utf8");
const perms = [
  "android.permission.INTERNET",
  "android.permission.ACCESS_NETWORK_STATE",
  "android.permission.ACCESS_WIFI_STATE",
  "android.permission.CHANGE_WIFI_MULTICAST_STATE"
];
for (const p of perms) {
  if (!manifest.includes(p)) {
    manifest = manifest.replace(
      "<application",
      `    <uses-permission android:name="${p}" />\n\n    <application`
    );
  }
}
if (!manifest.includes("android:usesCleartextTraffic")) {
  manifest = manifest.replace(
    "<application",
    '<application android:usesCleartextTraffic="true"'
  );
}
fs.writeFileSync(manifestPath, manifest, "utf8");
console.log("Patched AndroidManifest.xml with Wi-Fi / UDP permissions.");
