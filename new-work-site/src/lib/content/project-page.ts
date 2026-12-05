/**
 * Whether a Project's own page is on the website, and so what its gallery
 * cards open. The Studio reads the same rule (studio-new-work/schemaTypes/projectPage.ts).
 *
 * - notYet: no page is built; gallery cards open their photo or film in a pop-up.
 * - byLink: the page is built for sharing by link but never listed or indexed.
 * - live: the page is built and gallery cards open it.
 */
export type ProjectPage = 'notYet' | 'byLink' | 'live';

/** Also for Projects saved before the setting existed: the retired Feature
 * template had no page, and Hidden page meant by link only. */
export function projectPage(raw: Record<string, unknown>): ProjectPage {
  const stored = raw.pageStatus;
  if (stored === 'notYet' || stored === 'byLink' || stored === 'live') return stored;
  if (raw.template === 'feature') return 'notYet';
  return raw.unlisted === true ? 'byLink' : 'live';
}
