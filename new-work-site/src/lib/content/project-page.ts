/**
 * Whether a Project's own page is on the website, and so what its gallery
 * cards open. The Studio reads the same rule (studio-new-work/schemaTypes/projectPage.ts).
 *
 * - notYet: no page is built; gallery cards open their photo or film in a pop-up.
 * - byLink: the page is built for sharing by link but never listed or indexed.
 * - live: the page is built and gallery cards open it.
 */
export type ProjectPage = 'notYet' | 'byLink' | 'live';

/** With no setting, a page is not launched: nothing goes live by default.
 * The retired "Hidden page" switch still means Hidden. */
export function projectPage(raw: Record<string, unknown>): ProjectPage {
  const stored = raw.pageStatus;
  if (stored === 'notYet' || stored === 'byLink' || stored === 'live') return stored;
  return raw.unlisted === true ? 'byLink' : 'notYet';
}
