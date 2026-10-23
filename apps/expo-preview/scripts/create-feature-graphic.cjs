const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const background = path.join(root, 'assets', 'marketing', 'feature-background.png');
const icon = path.join(root, 'assets', 'play-store-icon-512.png');
const output = path.join(root, 'assets', 'marketing', 'play-store-feature-graphic-1024x500.png');
const iconData = fs.readFileSync(icon).toString('base64');

const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
  <defs>
    <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#101010" stop-opacity="0.94"/>
      <stop offset="0.57" stop-color="#101010" stop-opacity="0.67"/>
      <stop offset="0.78" stop-color="#101010" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="icon-clip"><rect x="57" y="54" width="56" height="56" rx="13"/></clipPath>
  </defs>
  <rect width="1024" height="500" fill="url(#shade)"/>
  <image href="data:image/png;base64,${iconData}" x="57" y="54" width="56" height="56" clip-path="url(#icon-clip)"/>
  <text x="129" y="93" fill="#FAF8F6" font-family="Segoe UI, Arial, sans-serif" font-size="31" font-weight="800">VocabJP</text>
  <rect x="58" y="149" width="49" height="5" rx="2.5" fill="#EF3628"/>
  <text x="55" y="225" fill="#FFFFFF" font-family="Segoe UI, Arial, sans-serif" font-size="66" font-weight="800" letter-spacing="-1.5">Yapon tilini</text>
  <text x="57" y="296" fill="#FF4738" font-family="Segoe UI, Arial, sans-serif" font-size="57" font-weight="800" letter-spacing="-1.3">oson o‘rganing</text>
  <text x="59" y="361" fill="#E7DEDA" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="600">Lug‘at  ·  JLPT  ·  O‘yinlar</text>
  <text x="59" y="438" fill="#9B928D" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="600">Har kuni yangi qadam</text>
</svg>`);

sharp(background)
  .resize(1024, 500, { fit: 'cover', position: 'centre' })
  .composite([{ input: overlay, top: 0, left: 0 }])
  .png({ compressionLevel: 9 })
  .toFile(output)
  .then(() => console.log(output))
  .catch((error) => { console.error(error); process.exitCode = 1; });
