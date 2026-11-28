import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const outDir = path.join(rootDir, "www");

const entriesToCopy = [
    "index.html",
    "manifest.webmanifest",
    "sw.js",
    "css",
    "js",
    "fonts",
    "vendor",
    "icons"
];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const entry of entriesToCopy) {
    const src = path.join(rootDir, entry);
    const dest = path.join(outDir, entry);
    if (!fs.existsSync(src)) {
        throw new Error(`Missing required web asset: ${entry}`);
    }
    fs.cpSync(src, dest, { recursive: true });
}

console.log("Built static web bundle in www/");
