// Serve the matching PDF.js worker unchanged as an ES module. Next 14's
// asset minifier treats new-URL worker imports as scripts and rejects import.meta.
const fs = require('node:fs');
const path = require('node:path');
const source = path.dirname(require.resolve('pdfjs-dist/package.json'));
const { version } = JSON.parse(fs.readFileSync(path.join(source, 'package.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Invalid PDF.js version');
const target = path.resolve(__dirname, '../public/pdfjs', version);
fs.mkdirSync(target, { recursive: true });
fs.copyFileSync(path.join(source, 'build/pdf.worker.min.mjs'), path.join(target, 'pdf.worker.min.mjs'));
for (const name of ['wasm', 'cmaps', 'standard_fonts']) fs.cpSync(path.join(source, name), path.join(target, name), { recursive: true });
fs.copyFileSync(path.join(source, 'LICENSE'), path.join(target, 'LICENSE'));
console.log(`PDF.js ${version} browser assets prepared.`);
