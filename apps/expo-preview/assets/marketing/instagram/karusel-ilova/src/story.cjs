// KitsuGO Instagram Story (1080x1920, 9:16) with an empty zone at the bottom for the link sticker.
// Usage: node story.cjs  -> ../story.png
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const sharp = require('D:/loyiha/co/node_modules/sharp');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SRC = __dirname;
const OUT = path.resolve(SRC, '..');
const A = '../../../app-store/variant-b/src/assets/';
const W = 1080, H = 1920;
const down = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';

const html = `<!doctype html>
<html lang="uz"><head><meta charset="utf-8">
<meta name="viewport" content="width=1080">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@700;800;900&family=Noto+Sans+JP:wght@700;900&display=block" rel="stylesheet">
<link rel="stylesheet" href="ig.css">
<title>KitsuGO Story</title>
<style>
  :root { --W: 1080px; --H: 1920px; }
  .topbar { top: 230px; justify-content: center; }
  .copy { top: 360px; }
  .headline { font-size: 118px; }
  .sub { font-size: 38px; margin-top: 26px; }
  .stage { position:absolute; left:0; right:0; top:760px; height:620px; z-index:4; overflow:hidden;
    -webkit-mask-image: linear-gradient(180deg, #000 75%, transparent 100%); mask-image: linear-gradient(180deg, #000 75%, transparent 100%); }
  .stage .phone { top: 100px; }
  .chips { position:absolute; right:60px; top:1010px; z-index:7; display:flex; flex-direction:column; gap:16px; align-items:flex-end; }
  .chip { position:relative; padding:16px 26px; border-radius:24px; font-weight:900; font-size:30px; }
  .chip small { display:block; font-weight:700; font-size:22px; color:var(--muted); margin-top:2px; }
  .hint { position:absolute; left:0; right:0; top:1405px; z-index:8; text-align:center; }
  .hint .t { font-weight:900; font-size:40px; }
  .hint .t b { color: var(--matcha-light); }
  .hint .d { font-weight:800; font-size:28px; color:var(--muted); margin-top:8px; }
  .hint svg { width:46px; height:46px; color:var(--matcha-light); margin-top:14px; }
</style></head>
<body><div class="slide">
  <div class="glow" style="width:1300px;height:1300px;left:-500px;top:900px;"></div>
  <div class="glow light soft" style="width:1000px;height:1000px;left:450px;top:-200px;"></div>
  <div class="glow soft" style="width:900px;height:900px;left:500px;top:1300px;"></div>
  <div class="seigaiha"></div>
  <div class="vignette"></div>

  <div class="topbar"><div class="brand"><img class="icon" src="${A}kitsugo-app-icon.png" alt=""><span class="word">Kitsu<b>GO</b></span></div></div>

  <div class="copy">
    <h1 class="headline">Yapon tilini<br><span class="hl">o‘zbekcha</span><br>o‘rganing</h1>
    <p class="sub">So‘zlar, o‘yinlar, JLPT N5 va AI ustoz</p>
  </div>

  <div class="stage">
    <div class="phone" style="--pw:470px"><div class="bezel"><div class="screen"><img src="${A}shot-home.png" alt=""></div></div><div class="island"></div><div class="glare"></div></div>
  </div>
  <img class="fox" src="${A}fox-welcome-v1.png" style="width:400px;left:-40px;top:1000px;" alt="">
  <div class="chips">
    <div class="glass chip">6 000+ so‘z<small>o‘zbekcha ma’nosi bilan</small></div>
    <div class="glass chip">Sensei AI<small>ovozli ustoz</small></div>
  </div>

  <div class="hint">
    <div class="t"><b>Bepul</b> yuklab oling</div>
    <div class="d">App Store · iPhone uchun</div>
    ${down}
  </div>
  <!-- y 1560–1740: Instagram link sticker uchun bo‘sh joy -->
</div></body></html>
`;

(async () => {
  const file = path.join(SRC, 'story.html');
  fs.writeFileSync(file, html);
  const raw = path.join(SRC, '_raw_story.png');
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${W},${H}`, '--virtual-time-budget=8000', '--default-background-color=161514ff',
    `--screenshot=${raw}`, 'file:///' + file.replace(/\\/g, '/'),
  ], { stdio: 'ignore' });
  await sharp(raw).resize(W, H, { fit: 'cover', position: 'top' }).flatten({ background: '#161514' })
    .removeAlpha().png({ compressionLevel: 9 }).toFile(path.join(OUT, 'story.png'));
  fs.unlinkSync(raw);
  console.log('story.png', W + 'x' + H);
})();
