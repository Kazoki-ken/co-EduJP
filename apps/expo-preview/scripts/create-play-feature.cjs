const path = require('node:path');
const sharp = require('sharp');

const assets = path.resolve(__dirname, '../assets');
const output = path.join(assets, 'play-store-feature-graphic-1024x500.png');

const background = Buffer.from(`
<svg width="1024" height="500" viewBox="0 0 1024 500" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#121827"/>
      <stop offset="1" stop-color="#241923"/>
    </linearGradient>
    <radialGradient id="glow">
      <stop offset="0" stop-color="#e1192d" stop-opacity=".23"/>
      <stop offset="1" stop-color="#e1192d" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="500" fill="url(#bg)"/>
  <circle cx="790" cy="125" r="325" fill="url(#glow)"/>
  <circle cx="945" cy="443" r="170" fill="none" stroke="#ffffff" stroke-opacity=".055" stroke-width="2"/>
  <circle cx="945" cy="443" r="125" fill="none" stroke="#ffffff" stroke-opacity=".055" stroke-width="2"/>
  <rect x="463" y="139" width="50" height="5" rx="2.5" fill="#fb3346"/>
  <text x="459" y="248" fill="#ffffff" font-family="Arial, sans-serif" font-size="88" font-weight="700" letter-spacing="-3">EduJP</text>
  <text x="463" y="307" fill="#e3e6ee" font-family="Arial, sans-serif" font-size="31">Yapon tilini o‘zbekcha o‘rganing</text>
  <text x="465" y="352" fill="#aeb7c6" font-family="Arial, sans-serif" font-size="20">Lug‘at  •  JLPT  •  Mashqlar</text>
</svg>`);

async function main() {
  const mark = await sharp(path.join(assets, 'edujp-mark.png'))
    .resize(336, 336)
    .png()
    .toBuffer();

  await sharp(background)
    .composite([{ input: mark, left: 76, top: 82 }])
    .png({ compressionLevel: 9 })
    .toFile(output);

  const info = await sharp(output).metadata();
  console.log(JSON.stringify({ output, width: info.width, height: info.height, bytes: (await require('node:fs/promises').stat(output)).size }));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
