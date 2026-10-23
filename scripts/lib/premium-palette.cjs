const fs = require('node:fs');
const path = require('node:path');

function restorePremium(source) {
  source = source.replace(/\b(bg|from|via|to|text|border|ring|shadow)-(red|orange|amber|yellow|rose|pink)-(\d+)/g, '$1-premium-$2-$3');
  if (!source.includes('className="premium-original"')) {
    source = source.replace('export default function PremiumPage() {', 'export default function PremiumPage() {\n  return <div className="premium-original"><PremiumPageContent /></div>;\n}\n\nfunction PremiumPageContent() {');
  }
  return source;
}

function apply(root) {
  const file = path.join(root, 'app/premium/page.tsx');
  if (fs.existsSync(file)) fs.writeFileSync(file, restorePremium(fs.readFileSync(file, 'utf8')));
}

module.exports = { apply, restorePremium };
if (require.main === module) apply(process.argv[2]);
