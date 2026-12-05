/**
 * Whether a Project's own page is on the website, and so what its gallery
 * cards open. The Studio reads the same rule (studio-new-work/schemaTypes/projectPage.ts).
 *
 * - notYet: no page is built; gallery cards open their photo or film in a pop-up.
 * - byLink: the page is built for sharing by link but never listed or indexed.
 * - live: the page is built and gallery cards open it.
 */
export type ProjectPage = 'notYet' | 'byLink' | 'live';

/** With no setting, a page is not launched: nothing goes live by default. */
export function projectPage(raw: Record<string, unknown>): ProjectPage {
  return raw.pageStatus === 'byLink' || raw.pageStatus === 'live' ? raw.pageStatus : 'notYet';
}
