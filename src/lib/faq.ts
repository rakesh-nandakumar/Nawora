import * as cheerio from 'cheerio';

/**
 * FAQPage data must say what the page says. The questions and answers are read from the visible
 * FAQ, so the two cannot drift apart. Pages without one keep their data as it is.
 */
export function withVisibleFaqs(main: string, path: string, jsonLd: unknown[]): unknown[] {
  if (!main.includes('nw-qa__item') && !main.includes('nw-faq__q')) return jsonLd;
  const $ = cheerio.load(main);
  const mainEntity = $('details.nw-faq, .nw-qa__item')
    .map((_, item) => {
      const question = $(item).find('h3').first();
      const answer = $(item).is('details') ? $(item).find('.nw-faq__a') : question.nextAll();
      return {
        '@type': 'Question',
        name: question.text().trim(),
        acceptedAnswer: { '@type': 'Answer', text: answer.text().replace(/\s+/g, ' ').trim() },
      };
    })
    .get()
    .filter((q) => q.name && q.acceptedAnswer.text);
  if (!mainEntity.length) return jsonLd;
  const rest = jsonLd.filter((node) => (node as { '@type'?: string })['@type'] !== 'FAQPage');
  return [...rest, { '@type': 'FAQPage', '@id': `{{SITE_URL}}${path}#faq`, mainEntity }];
}
