// Interaction checks against the running dev server.
//   node scripts/interactions.mjs
import { chromium } from 'playwright';

const BASE = 'http://localhost:4321';
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

const browser = await chromium.launch();

// --- desktop navigation -------------------------------------------------------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.hover('.nw-nav__toggle >> nth=0');
  await page.waitForTimeout(150);
  check('nav panel opens on hover', await page.locator('.nw-nav__panel.is-open').count() === 1);
  check('nav aria-expanded', (await page.locator('.nw-nav__toggle').first().getAttribute('aria-expanded')) === 'true');
  await page.keyboard.press('Escape');
  check('Escape closes nav', await page.locator('.nw-nav__panel.is-open').count() === 0);
  check('no console errors on home', errors.length === 0, errors.join('; '));
  await page.close();
}

// --- mobile drawer ------------------------------------------------------------
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.click('.nw-nav__burger');
  check('burger opens drawer', await page.locator('.nw-nav.is-open').count() === 1);
  check('burger aria-expanded', (await page.locator('.nw-nav__burger').getAttribute('aria-expanded')) === 'true');
  await page.click('.nw-nav__burger');
  check('burger closes drawer', await page.locator('.nw-nav.is-open').count() === 0);
  await page.close();
}

// --- consent ------------------------------------------------------------------
{
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  check('consent banner shown', await page.locator('#nw-consent').isVisible());
  await page.click('#nw-consent [data-consent="denied"]');
  check('consent banner hides', !(await page.locator('#nw-consent').isVisible()));
  const stored = await page.evaluate(() => localStorage.getItem('nw_consent'));
  check('consent stored', stored === 'denied', String(stored));
  await page.reload({ waitUntil: 'networkidle' });
  check('consent remembered', !(await page.locator('#nw-consent').isVisible()));
  await context.close();
}

// --- contact page: map and client validation ----------------------------------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + '/contacts/', { waitUntil: 'networkidle' });
  const before = await page.locator('[data-nw-map] iframe').count();
  await page.click('[data-nw-map-show]');
  await page.waitForTimeout(300);
  const after = await page.locator('[data-nw-map] iframe').count();
  check('contact map loads on demand', after === before + 1);

  await page.click('.nw-enquiry__form button[type="submit"]');
  check('empty form is blocked client-side', await page.locator('.nw-enquiry__form .nw-err').count() > 0);
  await page.close();
}

// --- lightbox -----------------------------------------------------------------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + '/awards-and-recognition/', { waitUntil: 'networkidle' });
  await page.click('a[data-lightbox] >> nth=0');
  await page.waitForTimeout(200);
  check('lightbox opens', await page.locator('dialog.nw-lightbox[open]').count() === 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check('lightbox closes on Escape', await page.locator('dialog.nw-lightbox[open]').count() === 0);
  await page.close();
}

// --- enquiry status message ---------------------------------------------------
{
  const page = await browser.newPage();
  await page.goto(BASE + '/contacts/?enquiry=sent', { waitUntil: 'networkidle' });
  check('success message after redirect', (await page.locator('.nw-enquiry__status .nw-alert--success').count()) === 1);
  await page.close();
}

// --- header and figures -------------------------------------------------------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.evaluate(() => window.scrollTo({ top: 1200, behavior: 'instant' }));
  await page.waitForTimeout(350);
  check('header hides on scroll down', (await page.locator('.nw-header.is-hidden').count()) === 1);
  await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
  await page.waitForTimeout(350);
  check('header returns on scroll up', (await page.locator('.nw-header.is-hidden').count()) === 0);
  await page.waitForTimeout(1600);
  const figures = await page.locator('.nw-statbar strong[data-count]').allTextContents();
  check(
    'figures count up on load',
    figures.some((f) => f.trim() === '700+') && figures.some((f) => f.trim() === '400+'),
    figures.join(' | ')
  );
  await page.close();
}

await browser.close();

let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
}
console.log(`\n${results.length - failed}/${results.length} passed`);
if (failed) process.exitCode = 1;
