// Generates slide-01..05.html from shared parts, renders them with headless Chrome,
// verifies PNG size (1320x2868, no alpha) and builds preview.jpg.
// Usage: node build.cjs [html|render|all]
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const SRC = __dirname;
const OUT = path.resolve(SRC, '..');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const W = 1320, H = 2868;

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@700;800;900&family=M+PLUS+Rounded+1c:wght@800&display=block" rel="stylesheet">`;

// sine "rolling hills" path across the whole 6600px strip
function hill(base, amp, wl, ph = 0) {
  let d = 'M0 2868';
  for (let x = 0; x <= 6600; x += 20) d += ' L' + x + ' ' + (base + amp * Math.sin((x + ph) / wl * 2 * Math.PI)).toFixed(1);
  return d + ' L6600 2868 Z';
}

// ---------- continuous background strip (6600 x 2868) ----------
function strip() {
  const glows = [0, 1, 2, 3, 4].map(i => `
    <circle cx="${i * W + 660}" cy="520" r="980" fill="url(#glowW)"/>`).join('');
  const rings = (cx, cy, rs, op) => rs.map(r =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#9AAE47" stroke-opacity="${op}" stroke-width="5"/>`).join('');
  return `<svg class="strip" viewBox="0 0 6600 2868" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="base" x1="0" y1="0" x2="6600" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#F6F3EA"/>
      <stop offset="0.22" stop-color="#EEF3DC"/>
      <stop offset="0.5" stop-color="#E4ECC6"/>
      <stop offset="0.75" stop-color="#EEF3DC"/>
      <stop offset="1" stop-color="#F6F3EA"/>
    </linearGradient>
    <radialGradient id="glowW"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.85"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
    <radialGradient id="glowG"><stop offset="0" stop-color="#C3D383" stop-opacity="0.75"/><stop offset="1" stop-color="#C3D383" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="6600" height="2868" fill="url(#base)"/>
  ${glows}
  <!-- soft matcha glows low on each slide -->
  <circle cx="660" cy="2300" r="900" fill="url(#glowG)"/>
  <circle cx="3300" cy="2200" r="1000" fill="url(#glowG)"/>
  <circle cx="5940" cy="2350" r="900" fill="url(#glowG)"/>
  <!-- blobs crossing slide boundaries -->
  <circle cx="1320" cy="2420" r="560" fill="#C3D383" fill-opacity="0.45"/>
  <circle cx="2640" cy="1180" r="300" fill="#C3D383" fill-opacity="0.40"/>
  <circle cx="3960" cy="2560" r="520" fill="#C3D383" fill-opacity="0.45"/>
  <circle cx="5280" cy="1250" r="330" fill="#C3D383" fill-opacity="0.40"/>
  <!-- continuous rolling hills along the bottom -->
  <path d="${hill(2470, 110, 1900)}" fill="#C3D383" fill-opacity="0.55"/>
  <path d="${hill(2640, 80, 1400, 700)}" fill="#9AAE47" fill-opacity="0.35"/>
  <!-- concentric rings (echo of the app's own header decoration) -->
  ${rings(1320, 2420, [700, 840], 0.28)}
  ${rings(2640, 1180, [420, 540], 0.25)}
  ${rings(3960, 2560, [660, 800], 0.28)}
  ${rings(5280, 1250, [450, 570], 0.25)}
  ${rings(1320 * 0 + 1250, 120, [260, 380], 0.22)}
  ${rings(6600 - 70, 140, [260, 380], 0.22)}
</svg>`;
}

const sparkle = (x, y, s, color = '#9AAE47', rot = 0) => `<svg class="sparkle" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;transform:rotate(${rot}deg)" viewBox="0 0 100 100"><path d="M50 0 C55 35 65 45 100 50 C65 55 55 65 50 100 C45 65 35 55 0 50 C35 45 45 35 50 0Z" fill="${color}"/></svg>`;

function phone({ shot, left, top, width, rotate = 0, z = 3 }) {
  return `<div class="phone" style="left:${left}px;top:${top}px;width:${width}px;transform:rotate(${rotate}deg);z-index:${z}">
  <span class="btn l1"></span><span class="btn l2"></span><span class="btn l3"></span><span class="btn r1"></span>
  <div class="screen"><img src="assets/${shot}" alt=""><div class="island"></div></div>
</div>`;
}

const sticker = (file, left, top, size, extra = '') =>
  `<img class="sticker" src="assets/${file}" style="left:${left}px;top:${top}px;width:${size}px;${extra}" alt="">`;

function page(i, title, body) {
  return `<!doctype html>
<html lang="uz"><head><meta charset="utf-8">
<title>KitsuGO ${title}</title>
${FONTS}
<link rel="stylesheet" href="style.css">
</head>
<body style="--i:${i}">
${strip()}
<div class="layer">
${body}
</div>
</body></html>`;
}

// ---------- slides ----------
const slides = [];

// 1 — Hero
slides.push(page(0, 'Hero', `
<div style="position:absolute;left:0;right:0;top:170px;display:flex;justify-content:center;align-items:center;gap:30px;z-index:5">
  <img src="assets/kitsugo-app-icon.png" style="width:138px;height:138px;border-radius:34px;box-shadow:0 18px 34px -10px rgba(40,48,14,.45), 0 0 0 4px #fff" alt="">
  <div style="font-weight:900;font-size:96px;letter-spacing:-2px;line-height:1">Kitsu<span style="color:var(--dark)">GO</span></div>
</div>
<div class="head" style="top:420px">
  <h1 class="h1" style="font-size:172px;line-height:1.0">Yapon tilini<br><span class="k">o‘zbekcha</span><br>o‘rganing</h1>
</div>
${phone({ shot: 'shot-home.png', left: 430, top: 1060, width: 800, rotate: 6 })}
${sticker('fox-welcome-v1.png', -130, 1720, 1020)}
${sparkle(1130, 960, 90, '#9AAE47', 10)}
${sparkle(1220, 1060, 50, '#C3D383')}
${sparkle(120, 1180, 80, '#9AAE47', -8)}
${sparkle(220, 1300, 44, '#85983D')}
`));

// 2 — Home / spaced repetition
slides.push(page(1, 'Takrorlash', `
<div class="head">
  <h1 class="h1">So‘zlarni<br><span class="k">unutmang</span></h1>
  <p class="sub">Aqlli takrorlash<br>har kuni eslatadi</p>
</div>
${phone({ shot: 'shot-home.png', left: 180, top: 1010, width: 960 })}
${sticker('fox-study-v1.png', 820, 2310, 570)}
${sparkle(1150, 700, 70, '#9AAE47', 12)}
${sparkle(110, 760, 46, '#C3D383')}
`));

// 3 — Dictionary
slides.push(page(2, 'Lug‘at', `
<div class="head">
  <h1 class="h1"><span class="k" style="font-size:190px;letter-spacing:-4px">6&nbsp;000+</span><br>so‘z</h1>
  <p class="sub">O‘qilishi va o‘zbekcha ma’nosi bilan</p>
</div>
${phone({ shot: 'shot-dictionary.png', left: 180, top: 1010, width: 960 })}
<div class="card" style="left:700px;top:1790px;width:560px;padding:42px 48px;transform:rotate(4deg)">
  <div style="font-family:'M PLUS Rounded 1c';font-weight:800;font-size:76px;line-height:1.1">悲しみ</div>
  <div style="font-family:'M PLUS Rounded 1c';font-weight:800;font-size:42px;color:var(--dark);margin-top:10px">かなしみ</div>
  <div style="font-weight:800;font-size:46px;color:var(--sub);margin-top:14px">qayg‘u</div>
</div>
${sparkle(1150, 900, 64, '#9AAE47', 8)}
${sparkle(120, 940, 44, '#C3D383')}
`));

// 4 — Games
slides.push(page(3, 'O‘yinlar', `
<div class="head">
  <h1 class="h1"><span class="k">O‘ynab</span><br>yodlang</h1>
  <p class="sub">Flashcard, test, juftliklar<br>va yozish mashqlari</p>
</div>
${phone({ shot: 'shot-games.png', left: 180, top: 1010, width: 960 })}
${sticker('fox-celebrate-v1.png', 790, 2290, 560)}
${sparkle(1150, 920, 64, '#9AAE47', 8)}
${sparkle(110, 960, 46, '#C3D383')}
`));

// 5 — Feature list
const feats = [
  ['dictionary-v2.png', 'Lug‘at', 'Yapon–o‘zbek lug‘ati', '#E3EDBE'],
  ['games-v2.png', 'O‘yinlar', '6 xil mashq', '#DCE6FF'],
  ['jlpt-v2.png', 'JLPT N5', 'Imtihon uslubidagi testlar', '#FFE3CF'],
  ['sensei-ai-v1.png', 'Sensei AI', 'Ovozli suhbat ustozi', '#E9E0FF'],
  ['study-notes-v1.png', 'Qaydlar', 'Shaxsiy o‘quv qaydlari', '#D5F0E3'],
];
slides.push(page(4, 'Hammasi', `
<div class="head">
  <h1 class="h1">Hammasi<br><span class="k">bir ilovada</span></h1>
</div>
<div style="position:absolute;left:90px;right:90px;top:640px;display:flex;flex-direction:column;gap:38px;z-index:5">
${feats.map(([ic, t, s, bg], k) => `  <div style="height:300px;border-radius:64px;background:${bg};display:flex;align-items:center;gap:30px;padding:0 50px 0 30px;box-shadow:0 26px 44px -18px rgba(40,48,14,.28), inset 0 0 0 3px rgba(255,255,255,.7);transform:rotate(${k % 2 ? 1 : -1}deg)">
    <img src="assets/${ic}" style="width:250px;height:250px;flex:none" alt="">
    <div style="flex:1;min-width:0">
      <div style="font-weight:900;font-size:80px;line-height:1.02;letter-spacing:-1px">${t}</div>
      <div style="font-weight:800;font-size:48px;line-height:1.2;color:var(--sub);margin-top:10px">${s}</div>
    </div>
  </div>`).join('\n')}
</div>
<div style="position:absolute;left:110px;top:2500px;display:flex;align-items:center;gap:26px;z-index:5">
  <img src="assets/kitsugo-app-icon.png" style="width:120px;height:120px;border-radius:30px;box-shadow:0 16px 30px -10px rgba(40,48,14,.45), 0 0 0 4px #fff" alt="">
  <div style="font-weight:900;font-size:84px;letter-spacing:-2px;line-height:1">Kitsu<span style="color:var(--dark)">GO</span></div>
</div>
${sticker('fox-encourage-v1.png', 860, 2290, 500)}
${sparkle(1130, 330, 70, '#9AAE47', 8)}
${sparkle(120, 360, 46, '#C3D383')}
`));

// ---------- build ----------
const mode = process.argv[2] || 'all';
const files = slides.map((html, k) => {
  const f = path.join(SRC, `slide-0${k + 1}.html`);
  fs.writeFileSync(f, html, 'utf8');
  return f;
});
if (mode === 'html') process.exit(0);

const sharp = require('D:/loyiha/co/node_modules/sharp');
const only = process.argv[3] ? process.argv[3].split(',').map(Number) : [1, 2, 3, 4, 5];

function pngHeader(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 1, 4) !== 'PNG') throw new Error('not png ' + file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), colorType: b[25] };
}

(async () => {
  for (const n of only) {
    const f = files[n - 1];
    const tmp = path.join(OUT, '0' + n + '.raw.png');
    const out = path.join(OUT, '0' + n + '.png');
    execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      '--window-size=' + W + ',' + H, '--virtual-time-budget=8000', '--screenshot=' + tmp,
      'file:///' + f.split(path.sep).join('/')], { stdio: 'ignore' });
    // drop the alpha channel (page is fully opaque; App Store rejects transparency)
    await sharp(tmp).flatten({ background: '#F6F3EA' }).removeAlpha().png({ compressionLevel: 9 }).toFile(out);
    fs.unlinkSync(tmp);
    const h = pngHeader(out);
    console.log(path.basename(out), h.w + 'x' + h.h, 'colorType=' + h.colorType, (h.w === W && h.h === H && h.colorType === 2) ? 'OK' : 'FAIL');
  }
  // preview strip
  const pw = 400, ph = Math.round(H * pw / W), gap = 0;
  const comps = [];
  for (let n = 1; n <= 5; n++) {
    const p = path.join(OUT, '0' + n + '.png');
    if (!fs.existsSync(p)) continue;
    comps.push({ input: await sharp(p).resize(pw, ph).toBuffer(), left: (n - 1) * (pw + gap), top: 0 });
  }
  await sharp({ create: { width: 5 * pw + 4 * gap, height: ph, channels: 3, background: '#ffffff' } })
    .composite(comps).jpeg({ quality: 88 }).toFile(path.join(OUT, 'preview.jpg'));
  console.log('preview.jpg', 5 * pw + 4 * gap, 'x', ph);
})();
