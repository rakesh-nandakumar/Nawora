// Re-downloads the few files HTTrack saved empty (or as 0-byte .html stubs)
// from the live ants.lk site into the design/ mirror.
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://ants.lk';
const DESIGN = path.resolve('design');

const targets = [
  ['/wp-content/themes/ants-theme/assets/js/nav.js', 'wp-content/themes/ants-theme/assets/js/nav.js'],
  ['/wp-content/themes/ants-theme/assets/js/motion.js', 'wp-content/themes/ants-theme/assets/js/motion.js'],
  ['/wp-content/themes/ants-theme/assets/js/form.js', 'wp-content/themes/ants-theme/assets/js/form.js'],
  ['/wp-content/themes/ants-theme/assets/js/contact.js', 'wp-content/themes/ants-theme/assets/js/contact.js'],
  ['/wp-content/themes/ants-theme/assets/js/lightbox.js', 'wp-content/themes/ants-theme/assets/js/lightbox.js'],
  ['/wp-content/themes/ants-theme/assets/js/case-filter.js', 'wp-content/themes/ants-theme/assets/js/case-filter.js'],
  ['/wp-content/themes/ants-theme/assets/img/world-dots.svg', 'wp-content/themes/ants-theme/assets/img/world-dots.svg'],
  ['/terms/', 'terms/index.html'],
  ['/billing-system-sri-lanka/', 'billing-system-sri-lanka/index.html'],
  ['/whatsapp-crm-in-sri-lanka/', 'whatsapp-crm-in-sri-lanka/index.html'],
  ['/online-member-registration-payment-workflow/', 'online-member-registration-payment-workflow/index.html'],
  ['/web-application-vulnerability-assessment/', 'web-application-vulnerability-assessment/index.html'],
  ['/category/ants-answer-hub/page/2/', 'category/ants-answer-hub/page/2/index.html'],
];

let failed = 0;
for (const [url, rel] of targets) {
  const dest = path.join(DESIGN, rel);
  const res = await fetch(BASE + url, { redirect: 'follow' });
  if (!res.ok) {
    console.error(`FAIL ${res.status} ${url}`);
    failed++;
    continue;
  }
  let body = Buffer.from(await res.arrayBuffer());
  if (rel.endsWith('.html')) {
    // Keep the mirror's local-relative form: rewrite absolute ants.lk links later in migrate.mjs.
    const text = body.toString('utf8');
    if (text.trim().length < 200) {
      console.error(`WARN short page ${url} (${text.length} chars)`);
    }
    body = Buffer.from(text, 'utf8');
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, body);
  console.log(`ok ${rel} (${body.length} bytes)`);
}

if (failed) {
  console.error(`${failed} download(s) failed`);
  process.exitCode = 1;
}
