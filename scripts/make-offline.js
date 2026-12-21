const fs = require("fs");
const path = require("path");
const https = require("https");
const { execSync } = require("child_process");

const wwwDir = path.join(__dirname, "..", "www");
const vendorDir = path.join(wwwDir, "vendor");
const htmlPath = path.join(wwwDir, "index.html");
const threePath = path.join(vendorDir, "three.min.js");
const cssPath = path.join(vendorDir, "tailwind.css");

fs.mkdirSync(vendorDir, { recursive: true });

function downloadFile(url, dest, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close();
        try { fs.unlinkSync(dest); } catch (_) {}
        if (redirectsLeft <= 0) return reject(new Error("Too many redirects for " + url));
        const nextUrl = new URL(res.headers.location, url).href;
        return downloadFile(nextUrl, dest, redirectsLeft - 1).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        file.close();
        fs.unlinkSync(dest);
        return reject(new Error("HTTP " + res.statusCode + " for " + url));
      }
      res.pipe(file);
      file.on("finish", () => { file.close(); resolve(); });
    }).on("error", (err) => {
      try { file.close(); fs.unlinkSync(dest); } catch (_) {}
      reject(err);
    });
  });
}

(async () => {
  console.log("[1/3] Downloading Three.js r128 for offline APK...");
  try {
    await downloadFile("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js", threePath);
  } catch (e) {
    console.warn("Primary CDN failed, trying unpkg fallback...", e.message);
    await downloadFile("https://unpkg.com/three@0.128.0/build/three.min.js", threePath);
  }
  const sz = fs.statSync(threePath).size;
  if (sz < 300000) throw new Error("Downloaded three.min.js seems invalid (" + sz + " bytes)");
  console.log("   -> three.min.js ready (" + Math.round(sz / 1024) + " KB)");

  console.log("[2/3] Compiling local Tailwind CSS (100% offline)...");
  execSync(`npx tailwindcss -c tailwind.config.js -i scripts/tailwind-input.css -o "${cssPath}" --minify`, {
    cwd: path.join(__dirname, ".."),
    stdio: "inherit"
  });

  console.log("[3/3] Rewriting www/index.html to use local offline assets...");
  let html = fs.readFileSync(htmlPath, "utf8");
  html = html.replace(
    /<!-- OFFLINE_CSS_START -->[\s\S]*?<!-- OFFLINE_CSS_END -->/,
    '<link rel="stylesheet" href="vendor/tailwind.css">'
  );
  html = html.replace(
    /<!-- OFFLINE_THREE_START -->[\s\S]*?<!-- OFFLINE_THREE_END -->/,
    '<script src="vendor/three.min.js"></script>'
  );
  fs.writeFileSync(htmlPath, html, "utf8");
  console.log("DONE! www/index.html is now 100% offline-ready.");
})();
