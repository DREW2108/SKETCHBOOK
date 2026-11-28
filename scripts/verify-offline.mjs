import fs from "node:fs";
import path from "node:path";
import http from "node:http";

const rootDir = process.cwd();

const webFiles = [
    "index.html",
    "css/fonts.css",
    "css/style.css",
    "js/app.js",
    "manifest.webmanifest",
    "sw.js"
];

for (const relFile of webFiles) {
    const content = fs.readFileSync(path.join(rootDir, relFile), "utf8");
    const matches = content.match(/https?:\/\/[^\s"'`)]+/g) || [];
    const external = matches.filter((u) => !u.includes("w3.org/2000/svg"));
    if (external.length > 0) {
        throw new Error(`External URL found in ${relFile}: ${external.join(", ")}`);
    }
}
console.log("CHECK 1 PASS: Zero external http/https dependencies in web files.");

const swText = fs.readFileSync(path.join(rootDir, "sw.js"), "utf8");
const assetMatches = [...swText.matchAll(/"(\.\/[^"]*)"/g)].map((m) => m[1]);
const bases = [".", "www", "android/app/src/main/assets/public"];

for (const asset of assetMatches) {
    const rel = asset === "./" ? "index.html" : asset.slice(2);
    for (const base of bases) {
        const full = path.join(rootDir, base, rel);
        if (!fs.existsSync(full)) {
            throw new Error(`Missing asset: ${full}`);
        }
    }
}
console.log(`CHECK 2 PASS: All ${assetMatches.length} Service Worker assets exist in root, www/, and android public assets.`);

const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "manifest.webmanifest"), "utf8"));
if (!Array.isArray(manifest.icons) || manifest.icons.length === 0) {
    throw new Error("manifest.webmanifest has no icons.");
}
for (const icon of manifest.icons) {
    if (!fs.existsSync(path.join(rootDir, icon.src))) {
        throw new Error(`Missing manifest icon: ${icon.src}`);
    }
}
console.log(`CHECK 3 PASS: manifest.webmanifest valid with ${manifest.icons.length} icons.`);

const server = http.createServer((req, res) => {
    const urlPath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const filePath = path.join(rootDir, "www", urlPath.replace(/^\/+/, ""));
    if (!fs.existsSync(filePath)) {
        res.statusCode = 404;
        res.end("Not found");
        return;
    }
    res.statusCode = 200;
    res.end(fs.readFileSync(filePath));
});

await new Promise((resolve, reject) => {
    server.listen(0, "127.0.0.1", async () => {
        const { port } = server.address();
        const checkUrls = [
            "/",
            "/manifest.webmanifest",
            "/sw.js",
            "/css/fonts.css",
            "/css/style.css",
            "/js/app.js",
            "/vendor/lucide.min.js",
            "/fonts/dm-sans-latin-400-normal.woff2",
            "/icons/icon-512.png"
        ];
        try {
            for (const u of checkUrls) {
                const response = await fetch(`http://127.0.0.1:${port}${u}`);
                if (response.status !== 200) {
                    throw new Error(`HTTP ${response.status} on ${u}`);
                }
            }
            console.log(`CHECK 4 PASS: Local static server served all ${checkUrls.length} PWA endpoints with HTTP 200.`);
            resolve();
        } catch (err) {
            reject(err);
        } finally {
            server.close();
        }
    });
});
