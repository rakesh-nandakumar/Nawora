// The logo's lettering on its own (the film's marbles build the symbol): node wordmark.cjs
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
(async () => {
  const src = path.join(__dirname, '../../public/brand/nawora-stacked-on-dark.svg'), out = path.join(__dirname, '.build/wordmark.png');
  const svg = fs.readFileSync(src, 'utf8').replace(/<g transform[^>]*>[\s\S]*?<\/g>/, '');
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), width = 680;
  // PW_CHROMIUM points at an already-installed browser when Playwright's own is missing
  const exe = process.env.PW_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
  const browser = await chromium.launch({ executablePath: exe }), page = await browser.newPage({ viewport: { width, height: Math.ceil((width * h) / w) } });
  await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${width}px;height:auto}</style>` + svg.replace(/ (width|height)="[^"]*"/g, ''));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out, omitBackground: true });
  await browser.close();
})();
