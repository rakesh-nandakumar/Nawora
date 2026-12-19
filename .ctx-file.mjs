import fs from 'node:fs';
const [file, term] = process.argv.slice(2);
const j = JSON.parse(fs.readFileSync(file, 'utf8'));
const s = j.main;
let i = 0;
let n = 0;
while ((i = s.indexOf(term, i)) >= 0 && n < 6) {
  console.log(`\n--- ${file} [${term}] ---`);
  console.log(s.slice(Math.max(0, i - 350), i + 350).replace(/\n/g, ' '));
  i += term.length;
  n++;
}
