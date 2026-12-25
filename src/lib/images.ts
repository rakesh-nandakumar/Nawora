/**
 * Photos and illustrations keep their file names, and browsers keep the files. Raise VERSION when
 * files in public/images/uploads/ are replaced, so returning visitors fetch the new ones.
 * 2: empty files repaired (2026-12-23).
 */
const VERSION = 2;

/** Adds the version to every /images/uploads/ URL in a URL, a srcset or a block of HTML. */
export const imageVersion = (html: string): string =>
  html.replace(/\/images\/uploads\/[\w./-]+\.(?:webp|jpe?g|png)(?!\?)/g, `$&?v=${VERSION}`);
