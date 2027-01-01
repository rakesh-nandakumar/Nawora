/**
 * Photos and illustrations keep their file names, and browsers keep the files. Raise VERSION when
 * files in public/images/uploads/, companies/ or deck/ are replaced, so returning visitors fetch
 * the new ones.
 * 2: empty files repaired (2026-12-23).
 * 3: company and deck pictures regenerated (2027-01-01).
 */
const VERSION = 3;

/** Adds the version to every such URL in a URL, a srcset or a block of HTML. */
export const imageVersion = (html: string): string =>
  html.replace(/\/images\/(?:uploads|companies|deck)\/[\w./-]+\.(?:webp|jpe?g|png)(?!\?)/g, `$&?v=${VERSION}`);
