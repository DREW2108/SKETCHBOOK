import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const rootDir = process.cwd();
const iconsDir = path.join(rootDir, "icons");
const androidResDir = path.join(rootDir, "android/app/src/main/res");

fs.mkdirSync(iconsDir, { recursive: true });

function buildIconSvg({ maskable = false, transparentBg = false, scale = 0.82 } = {}) {
    const effectiveScale = maskable ? 0.62 : scale;
    const offset = (512 * (1 - effectiveScale)) / 2;

    const bgRect = transparentBg
        ? ""
        : `<rect width="512" height="512" ${maskable ? "" : 'rx="116"'} fill="url(#bgGlow)"/>
           ${maskable ? "" : '<rect x="18" y="18" width="476" height="476" rx="102" fill="rgba(255,255,255,0.03)" stroke="url(#cardStroke)" stroke-width="4"/>'}`;

    return `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bgGlow" cx="30%" cy="25%" r="85%">
      <stop offset="0%" stop-color="#221942"/>
      <stop offset="55%" stop-color="#100E1B"/>
      <stop offset="100%" stop-color="#09090F"/>
    </radialGradient>
    <linearGradient id="lavenderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#DDD6FE"/>
      <stop offset="55%" stop-color="#A78BFA"/>
      <stop offset="100%" stop-color="#7C3AED"/>
    </linearGradient>
    <linearGradient id="cardStroke" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="rgba(255,255,255,0.28)"/>
      <stop offset="100%" stop-color="rgba(167,139,250,0.12)"/>
    </linearGradient>
  </defs>

  ${bgRect}

  <g transform="translate(${offset}, ${offset}) scale(${effectiveScale * (512 / 24)})">
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9" fill="none" stroke="url(#lavenderGrad)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M20 3v4" fill="none" stroke="#DDD6FE" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M22 5h-4" fill="none" stroke="#DDD6FE" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`.trim();
}

function buildRoundSvg() {
    const effectiveScale = 0.68;
    const offset = (512 * (1 - effectiveScale)) / 2;

    return `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bgGlow" cx="30%" cy="25%" r="85%">
      <stop offset="0%" stop-color="#221942"/>
      <stop offset="55%" stop-color="#100E1B"/>
      <stop offset="100%" stop-color="#09090F"/>
    </radialGradient>
    <linearGradient id="lavenderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#DDD6FE"/>
      <stop offset="55%" stop-color="#A78BFA"/>
      <stop offset="100%" stop-color="#7C3AED"/>
    </linearGradient>
  </defs>
  <circle cx="256" cy="256" r="256" fill="url(#bgGlow)"/>
  <g transform="translate(${offset}, ${offset}) scale(${effectiveScale * (512 / 24)})">
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9" fill="none" stroke="url(#lavenderGrad)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M20 3v4" fill="none" stroke="#DDD6FE" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M22 5h-4" fill="none" stroke="#DDD6FE" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`.trim();
}

function buildSplashSvg(width, height) {
    const iconSize = Math.round(Math.min(width, height) * 0.24);
    const x = Math.round((width - iconSize) / 2);
    const y = Math.round((height - iconSize) / 2);
    const scale = iconSize / 24;

    return `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <radialGradient id="splashGlow" cx="50%" cy="45%" r="60%">
      <stop offset="0%" stop-color="#1A1530"/>
      <stop offset="100%" stop-color="#09090F"/>
    </radialGradient>
    <linearGradient id="lavenderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#DDD6FE"/>
      <stop offset="55%" stop-color="#A78BFA"/>
      <stop offset="100%" stop-color="#7C3AED"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#splashGlow)"/>
  <g transform="translate(${x}, ${y}) scale(${scale})">
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9" fill="none" stroke="url(#lavenderGrad)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M20 3v4" fill="none" stroke="#DDD6FE" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M22 5h-4" fill="none" stroke="#DDD6FE" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`.trim();
}

const standardSvg = Buffer.from(buildIconSvg({ maskable: false }));
const maskableSvg = Buffer.from(buildIconSvg({ maskable: true }));
const foregroundSvg = Buffer.from(buildIconSvg({ maskable: false, transparentBg: true, scale: 0.56 }));
const roundSvg = Buffer.from(buildRoundSvg());

const pwaTargets = [
    { file: "icon-192.png", size: 192, svg: standardSvg },
    { file: "icon-512.png", size: 512, svg: standardSvg },
    { file: "icon-maskable-512.png", size: 512, svg: maskableSvg },
    { file: "apple-touch-icon.png", size: 180, svg: maskableSvg },
    { file: "favicon-32.png", size: 32, svg: standardSvg }
];

for (const { file, size, svg } of pwaTargets) {
    await sharp(svg)
        .resize(size, size)
        .png({ compressionLevel: 9 })
        .toFile(path.join(iconsDir, file));
}
console.log(`Generated ${pwaTargets.length} PWA icons in icons/`);

if (fs.existsSync(androidResDir)) {
    const mipmapSpecs = [
        { dir: "mipmap-mdpi", launcher: 48, foreground: 108 },
        { dir: "mipmap-hdpi", launcher: 72, foreground: 162 },
        { dir: "mipmap-xhdpi", launcher: 96, foreground: 216 },
        { dir: "mipmap-xxhdpi", launcher: 144, foreground: 324 },
        { dir: "mipmap-xxxhdpi", launcher: 192, foreground: 432 }
    ];

    for (const { dir, launcher, foreground } of mipmapSpecs) {
        const targetDir = path.join(androidResDir, dir);
        fs.mkdirSync(targetDir, { recursive: true });
        await sharp(standardSvg).resize(launcher, launcher).png({ compressionLevel: 9 }).toFile(path.join(targetDir, "ic_launcher.png"));
        await sharp(roundSvg).resize(launcher, launcher).png({ compressionLevel: 9 }).toFile(path.join(targetDir, "ic_launcher_round.png"));
        await sharp(foregroundSvg).resize(foreground, foreground).png({ compressionLevel: 9 }).toFile(path.join(targetDir, "ic_launcher_foreground.png"));
    }

    const resEntries = fs.readdirSync(androidResDir, { withFileTypes: true });
    let splashCount = 0;
    for (const entry of resEntries) {
        if (!entry.isDirectory() || !entry.name.startsWith("drawable")) continue;
        const splashPath = path.join(androidResDir, entry.name, "splash.png");
        if (!fs.existsSync(splashPath)) continue;

        const meta = await sharp(splashPath).metadata();
        const w = meta.width || 480;
        const h = meta.height || 800;
        const svgBuf = Buffer.from(buildSplashSvg(w, h));
        await sharp(svgBuf).png({ compressionLevel: 9 }).toFile(splashPath);
        splashCount += 1;
    }

    console.log(`Generated Android mipmap icons and ${splashCount} splash screens`);
}
