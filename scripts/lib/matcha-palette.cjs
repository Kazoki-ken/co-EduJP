const fs = require('node:fs');
const path = require('node:path');

// Keep decorative shades at their existing lightness, with a Matcha hue.
function accent(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
  if (!delta) return hex;
  const lightness = (max + min) / 2;
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  hue = (hue * 60 + 360) % 360;
  if ((hue > 70 && hue < 330) || saturation < 0.2) return hex;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * Math.min(saturation, 0.42);
  const offset = lightness - chroma / 2;
  return '#' + [chroma * 0.8, chroma, 0].map(v => Math.round((v + offset) * 255).toString(16).padStart(2, '0')).join('').toUpperCase() + hex.slice(7);
}

function recolor(source) {
  source = source.replace(/background:\s*#(?:faf7f2|e7e4df)/gi, 'background: #FFFFFF')
    .replaceAll('#8a4f22', '#586625')
    .replace(/background:\s*#586625;\s*color:\s*white/gi, 'background: #9AAE47; color: #202817');
  let output = source.replace(/#[\da-f]{6}(?:[\da-f]{2})?\b/gi, accent);
  output = output.replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(\s*,\s*[\d.]+)?\s*\)/g, (color, r, g, b, alpha = '') => {
    const hex = '#' + [r, g, b].map(v => Number(v).toString(16).padStart(2, '0')).join('');
    const next = accent(hex);
    if (next === hex) return color;
    return `${alpha ? 'rgba' : 'rgb'}(${[1, 3, 5].map(i => parseInt(next.slice(i, i + 2), 16)).join(',')}${alpha})`;
  });
  // Standalone policy pages do not use Tailwind's shared theme.
  output = output.replace(/background:\s*#(?:faf7f2|e7e4df)/gi, 'background: #FFFFFF')
    .replace(/background:\s*#586429;\s*color:\s*white/gi, 'background: #9AAE47; color: #202817');
  return output;
}

function apply(root) {
  const changed = [];
  function visit(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.name === 'premium') continue;
      if (entry.isDirectory()) { visit(file); continue; }
      if (!/\.(tsx?|jsx?|css|html|svg)$/.test(file) || file.endsWith('globals.css')) continue;
      const before = fs.readFileSync(file, 'utf8'), after = recolor(before);
      if (before !== after) { fs.writeFileSync(file, after); changed.push(path.relative(root, file)); }
    }
  }
  for (const dir of ['app', 'components', 'lib', 'public']) visit(path.join(root, dir));
  return changed;
}

module.exports = { apply, recolor };
if (require.main === module) console.log(JSON.stringify({ recolored: apply(process.argv[2]) }));
