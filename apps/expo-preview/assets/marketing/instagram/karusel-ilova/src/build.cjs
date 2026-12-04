// KitsuGO Instagram carousel: writes 01..05.html and renders ../01..05.png (1440x1800, 4:5) + ../preview.jpg
// Usage: node build.cjs [01 02 ...]
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const sharp = require('D:/loyiha/co/node_modules/sharp');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SRC = __dirname;
const OUT = path.resolve(SRC, '..');
const A = '../../../app-store/variant-b/src/assets/';
const SCALE = 4 / 3; // 1080x1350 layout -> 1440x1800 pixels
const W = 1440, H = 1800;

const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const mic = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const download = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';

const topbar = (n) => `
  <div class="topbar">
    <div class="brand"><img class="icon" src="${A}kitsugo-app-icon.png" alt=""><span class="word">Kitsu<b>GO</b></span></div>
    <div class="count">${n}/5</div>
  </div>`;
const atmosphere = `
  <div class="glow" style="width:1200px;height:1200px;left:-420px;top:820px;"></div>
  <div class="glow light soft" style="width:900px;height:900px;left:520px;top:-300px;"></div>
  <div class="glow soft" style="width:760px;height:760px;left:640px;top:1000px;"></div>
  <div class="seigaiha"></div>
  <div class="vignette"></div>`;
const phone = (shot, style) => `
  <div class="phone" style="${style}"><div class="bezel"><div class="screen"><img src="${A}${shot}" alt=""></div></div><div class="island"></div><div class="glare"></div></div>`;

const slides = {
  '01': {
    css: `.copy{top:190px} .headline{font-size:108px}
      .swipe{position:absolute;right:70px;bottom:70px;z-index:9}`,
    body: `${topbar(1)}
  <div class="copy">
    <h1 class="headline">Yapon tilini<br><span class="hl">o‘zbekcha</span><br>o‘rganing</h1>
    <p class="sub">So‘zlar, o‘yinlar, JLPT N5 va AI ustoz</p>
  </div>
  ${phone('shot-home.png', 'top:690px;left:330px;--pw:480px')}
  <img class="fox" src="${A}fox-welcome-v1.png" style="width:440px;left:-60px;top:930px;" alt="">
  <div class="swipe pill">Surib ko‘ring ${arrow}</div>`,
  },
  '02': {
    css: `.card{left:60px;top:930px;padding:26px 34px 28px;min-width:330px}
      .card .jp{font-family:"Noto Sans JP";font-weight:900;font-size:64px;line-height:1.1}
      .card .rd{font-weight:800;font-size:26px;color:var(--matcha-light);margin-top:4px}
      .card .uz{font-weight:900;font-size:40px;margin-top:12px;display:flex;align-items:center;gap:14px}
      .card .uz i{width:12px;height:12px;border-radius:50%;background:var(--matcha)}`,
    body: `${topbar(2)}
  <div class="copy">
    <div class="kicker"><span class="num">01</span>Lug‘at</div>
    <h1 class="headline"><span class="hl">6 000+</span> so‘z</h1>
    <p class="sub">O‘qilishi va o‘zbekcha ma’nosi bilan.<br>Aqlli takrorlash har kuni eslatadi.</p>
  </div>
  ${phone('shot-dictionary.png', 'top:560px;left:350px')}
  <div class="glass card"><div class="jp">こんにちは</div><div class="rd">konnichiwa</div><div class="uz"><i></i>Salom</div></div>`,
  },
  '03': {
    css: ``,
    body: `${topbar(3)}
  <div class="copy">
    <div class="kicker"><span class="num">02</span>O‘yinlar</div>
    <h1 class="headline">O‘ynab <span class="hl">yodlang</span></h1>
    <p class="sub">Flashcard, test, juftliklar<br>va yozish mashqlari</p>
  </div>
  ${phone('shot-games.png', 'top:560px')}
  <img class="fox" src="${A}fox-celebrate-v1.png" style="width:400px;left:690px;top:940px;" alt="">`,
  },
  '04': {
    css: `.panel{left:540px;right:70px;top:610px;padding:30px 30px 18px}
      .panel h3{font-weight:900;font-size:30px;color:var(--matcha-light);letter-spacing:.5px;margin:0 6px 16px}
      .row{display:flex;align-items:center;gap:18px;padding:16px 10px;border-top:1.5px solid rgba(195,211,131,0.16)}
      .row .dot{width:52px;height:52px;border-radius:16px;flex:none;display:grid;place-items:center;
        font-family:"Noto Sans JP";font-weight:900;font-size:28px;color:var(--ink);background:linear-gradient(180deg,#CFDD95,#9AAE47)}
      .row .t{font-weight:900;font-size:33px;line-height:1.1}
      .row .d{font-weight:700;font-size:23px;color:var(--muted);margin-top:4px}
      .micbar{position:absolute;left:70px;right:70px;bottom:70px;z-index:8;display:flex;align-items:center;gap:26px;
        padding:22px 30px;border-radius:32px}
      .micbtn{width:96px;height:96px;border-radius:50%;flex:none;display:grid;place-items:center;color:var(--ink);
        background:linear-gradient(180deg,#CFDD95,#9AAE47);box-shadow:0 0 0 12px rgba(154,174,71,0.18),0 0 50px rgba(154,174,71,0.5)}
      .micbtn svg{width:48px;height:48px}
      .micbar .t{font-weight:900;font-size:36px}
      .micbar .d{font-weight:700;font-size:25px;color:var(--muted);margin-top:4px}`,
    body: `${topbar(4)}
  <div class="copy">
    <div class="kicker"><span class="num">03</span>Sensei AI</div>
    <h1 class="headline">Sensei bilan<br><span class="hl">gaplashing</span></h1>
    <p class="sub">Ovozli AI ustoz — yaponcha va o‘zbekcha</p>
  </div>
  <img class="fox" src="${A}fox-encourage-v1.png" style="width:560px;left:-40px;top:590px;" alt="">
  <div class="glass panel">
    <h3>Xarakterni tanlang</h3>
    <div class="row"><div class="dot">静</div><div><div class="t">Klassik Sensei</div><div class="d">Vazmin va tushunarli ustoz</div></div></div>
    <div class="row"><div class="dot">友</div><div><div class="t">Do‘stona Sensei</div><div class="d">Yaponiya haqida iliq suhbat</div></div></div>
    <div class="row"><div class="dot">師</div><div><div class="t">Qattiqqo‘l Sensei</div><div class="d">Aniq tuzatish va intizom</div></div></div>
    <div class="row"><div class="dot">怒</div><div><div class="t">Jahldor Sensei</div><div class="d">Xatolaringiz ustidan hazil</div></div></div>
  </div>
  <div class="glass micbar"><div class="micbtn">${mic}</div><div><div class="t">Mikrofonni bosing va gapiring</div><div class="d">Sensei sizga ovoz bilan javob beradi</div></div></div>`,
  },
  '05': {
    css: `.copy{top:170px}
      .grid{position:absolute;left:70px;right:70px;top:470px;z-index:7;display:grid;grid-template-columns:1fr 1fr;gap:24px}
      .feat{position:relative;display:flex;flex-direction:column;justify-content:center;gap:6px;height:236px;padding:22px 28px}
      .feat img{position:absolute;right:14px;top:14px;width:130px;height:130px;filter:drop-shadow(0 12px 18px rgba(0,0,0,0.45))}
      .feat .t{font-weight:900;font-size:46px;line-height:1.05;letter-spacing:-.5px;margin-top:92px}
      .feat .d{font-weight:700;font-size:26px;line-height:1.2;color:var(--muted);margin-top:6px}
      .cta{position:absolute;left:70px;top:1030px;z-index:8;display:flex;flex-direction:column;align-items:flex-start;gap:22px}
      .cta .pill{height:100px;padding:0 44px;border-radius:50px;font-size:42px;gap:18px}
      .cta .pill svg{width:44px;height:44px}
      .cta .meta{font-weight:800;font-size:32px;color:var(--muted);padding-left:10px}
      .cta .meta b{color:var(--matcha-light)}`,
    body: `${topbar(5)}
  <div class="copy">
    <h1 class="headline">Hammasi<br><span class="hl">bir ilovada</span></h1>
  </div>
  <div class="grid">
    <div class="glass feat" style="position:relative"><img src="${A}dictionary-v2.png" alt=""><div><div class="t">Lug‘at</div><div class="d">Yapon–o‘zbek lug‘ati</div></div></div>
    <div class="glass feat" style="position:relative"><img src="${A}games-v2.png" alt=""><div><div class="t">O‘yinlar</div><div class="d">So‘zlaringizdan mashqlar</div></div></div>
    <div class="glass feat" style="position:relative"><img src="${A}jlpt-v2.png" alt=""><div><div class="t">JLPT N5</div><div class="d">Imtihon uslubidagi testlar</div></div></div>
    <div class="glass feat" style="position:relative"><img src="${A}sensei-ai-v1.png" alt=""><div><div class="t">Sensei AI</div><div class="d">Ovozli suhbat ustozi</div></div></div>
  </div>
  <div class="cta">
    <div class="pill">${download} App Store’dan yuklab oling</div>
    <div class="meta"><b>Bepul</b> · iPhone uchun · edujp.uz</div>
  </div>
  <img class="fox" src="${A}fox-study-v1.png" style="width:400px;left:700px;top:1000px;z-index:5" alt="">`,
  },
};

const page = (id, s) => `<!doctype html>
<html lang="uz"><head><meta charset="utf-8">
<meta name="viewport" content="width=1080">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@700;800;900&family=Noto+Sans+JP:wght@700;900&display=block" rel="stylesheet">
<link rel="stylesheet" href="ig.css">
<title>KitsuGO IG ${id}</title>
<style>${s.css}</style></head>
<body><div class="slide">${atmosphere}
${s.body}
</div></body></html>
`;

(async () => {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(slides);
  for (const id of ids) {
    const html = path.join(SRC, id + '.html');
    fs.writeFileSync(html, page(id, slides[id]));
    const raw = path.join(SRC, '_raw_' + id + '.png');
    const out = path.join(OUT, id + '.png');
    execFileSync(CHROME, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', `--force-device-scale-factor=${SCALE}`,
      '--window-size=1080,1350', '--virtual-time-budget=8000', '--default-background-color=161514ff',
      `--screenshot=${raw}`, 'file:///' + html.replace(/\\/g, '/'),
    ], { stdio: 'ignore' });
    await sharp(raw).resize(W, H, { fit: 'cover', position: 'top' }).flatten({ background: '#161514' })
      .removeAlpha().png({ compressionLevel: 9 }).toFile(out);
    const m = await sharp(raw).metadata();
    fs.unlinkSync(raw);
    console.log(`${id}.png  raw ${m.width}x${m.height} -> ${W}x${H}`);
  }
  const all = Object.keys(slides).map((i) => path.join(OUT, i + '.png'));
  if (all.every((f) => fs.existsSync(f))) {
    const th = 720, tw = Math.round(W * th / H), gap = 20, pad = 30;
    const comps = await Promise.all(all.map(async (f, i) => ({
      input: await sharp(f).resize(tw, th).toBuffer(), left: pad + i * (tw + gap), top: pad,
    })));
    await sharp({ create: { width: pad * 2 + tw * 5 + gap * 4, height: th + pad * 2, channels: 3, background: '#0c0c0b' } })
      .composite(comps).jpeg({ quality: 90 }).toFile(path.join(OUT, 'preview.jpg'));
    console.log('preview.jpg written');
  }
})();
