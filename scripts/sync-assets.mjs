import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const fontsDir = path.join(rootDir, "fonts");
const vendorDir = path.join(rootDir, "vendor");

fs.mkdirSync(fontsDir, { recursive: true });
fs.mkdirSync(vendorDir, { recursive: true });

fs.copyFileSync(
    path.join(rootDir, "node_modules/lucide/dist/umd/lucide.min.js"),
    path.join(vendorDir, "lucide.min.js")
);

const specs = [
    ["@fontsource/dm-sans", [400, 500, 600, 700]],
    ["@fontsource/cormorant-garamond", [400, 500, 600]]
];

let css = "/* Local self-hosted fonts (zero external dependencies) */\n\n";

for (const [pkg, weights] of specs) {
    for (const weight of weights) {
        const cssPath = path.join(rootDir, "node_modules", pkg, `${weight}.css`);
        const raw = fs.readFileSync(cssPath, "utf8");
        const blocks = raw.split(/\r?\n\r?\n/).filter((block) => block.includes("latin"));

        for (const block of blocks) {
            const match = block.match(/\.\/files\/([a-z0-9-]+-normal\.woff2)/);
            if (!match) continue;

            const fileName = match[1];
            fs.copyFileSync(
                path.join(rootDir, "node_modules", pkg, "files", fileName),
                path.join(fontsDir, fileName)
            );

            const updatedBlock = block.replace(
                /src:\s*url\(\.\/files\/[^)]+\.woff2\)\s*format\(['"]woff2['"]\)[^;]*;/,
                `src: url("../fonts/${fileName}") format("woff2");`
            );

            css += `${updatedBlock.trim()}\n\n`;
        }
    }
}

fs.writeFileSync(path.join(rootDir, "css/fonts.css"), `${css.trim()}\n`, "utf8");
console.log(`Bundled ${fs.readdirSync(fontsDir).length} font files and vendor/lucide.min.js`);
