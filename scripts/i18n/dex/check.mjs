// Validates a translated chunk against its English source.
// Usage: node scripts/i18n/dex/check.mjs scripts/i18n/dex/en-01.json scripts/i18n/dex/pt-01.json
import { readFileSync } from 'node:fs';

const [enFile, ptFile] = process.argv.slice(2);
const en = JSON.parse(readFileSync(enFile, 'utf8'));
const pt = JSON.parse(readFileSync(ptFile, 'utf8'));
const problems = [];
for (const k of Object.keys(en)) {
  const v = pt[k];
  if (typeof v !== 'string' || !v.trim()) problems.push(`${k}: missing`);
  else if (v.trim() === en[k].trim()) problems.push(`${k}: identical to English`);
  else if (/\n/.test(v)) problems.push(`${k}: line break`);
  else if (v.length < en[k].length * 0.6 || v.length > en[k].length * 1.8)
    problems.push(`${k}: suspicious length (${en[k].length} → ${v.length})`);
}
for (const k of Object.keys(pt)) if (!(k in en)) problems.push(`${k}: extra key`);
console.log(problems.length ? problems.join('\n') : `OK: ${Object.keys(en).length} entries`);
process.exit(problems.length ? 1 : 0);
