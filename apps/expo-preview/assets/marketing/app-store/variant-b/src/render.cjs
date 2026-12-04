// Render slides 01..05.html -> ../0N.png (1320x2868, RGB, no alpha) and ../preview.jpg
// Usage: node render.cjs [01 02 ...]
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const sharp = require('D:/loyiha/co/node_modules/sharp');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SRC = __dirname;
const OUT = path.resolve(SRC, '..');
const W = 1320, H = 2868;
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['01', '02', '03', '04', '05'];

function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 12, 16) !== 'IHDR') throw new Error('not a PNG: ' + file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), colorType: b[25] };
}

(async () => {
  for (const id of ids) {
    const html = path.join(SRC, id + '.html');
    const raw = path.join(SRC, '_raw_' + id + '.png');
    const out = path.join(OUT, id + '.png');
    execFileSync(CHROME, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      `--window-size=${W},${H}`, '--virtual-time-budget=8000', '--default-background-color=161514ff',
      `--screenshot=${raw}`, 'file:///' + html.replace(/\\/g, '/'),
    ], { stdio: 'ignore' });
    // flatten onto the background colour and drop the alpha channel
    await sharp(raw).flatten({ background: '#161514' }).removeAlpha().png({ compressionLevel: 9 }).toFile(out);
    fs.unlinkSync(raw);
    const s = pngSize(out);
    const ok = s.w === W && s.h === H && s.colorType === 2;
    console.log(`${id}.png  ${s.w}x${s.h}  colorType=${s.colorType} (2=RGB)  ${ok ? 'OK' : 'BAD'}`);
    if (!ok) process.exitCode = 1;
  }

  // preview strip: five slides side by side
  const all = ['01', '02', '03', '04', '05'].map(i => path.join(OUT, i + '.png'));
  if (all.every(f => fs.existsSync(f))) {
    const th = 840, tw = Math.round(W * th / H), gap = 24, pad = 40;
    const width = pad * 2 + tw * 5 + gap * 4;
    const comps = await Promise.all(all.map(async (f, i) => ({
      input: await sharp(f).resize(tw, th).toBuffer(), left: pad + i * (tw + gap), top: pad,
    })));
    await sharp({ create: { width, height: th + pad * 2, channels: 3, background: '#0c0c0b' } })
      .composite(comps).jpeg({ quality: 90 }).toFile(path.join(OUT, 'preview.jpg'));
    const m = await sharp(path.join(OUT, 'preview.jpg')).metadata();
    console.log(`preview.jpg  ${m.width}x${m.height}`);
  }
})();
