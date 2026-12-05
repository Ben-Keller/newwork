/**
 * Whether a Project's own page is on the website, and so what its gallery
 * cards open. The website reads the same rule (new-work-site/src/lib/content).
 *
 * - notYet: no page is built; gallery cards open their photo or film in a
 *   pop-up. The page can be worked on and published meanwhile.
 * - byLink ("Hidden"): the page is built for sharing by link, but left off the
 *   homepage, next/previous links and search engines.
 * - live: the page is built and gallery cards open it.
 */
export type ProjectPage = 'notYet' | 'byLink' | 'live'

export const PROJECT_PAGE_OPTIONS: {value: ProjectPage; title: string; short: string}[] = [
  {value: 'notYet', title: 'Not launched yet: its gallery tiles open a pop-up', short: 'Pop-up only'},
  {value: 'live', title: 'Live: its gallery tiles open the page', short: 'Page live'},
  {value: 'byLink', title: 'Hidden: works by link, off the homepage and search', short: 'Hidden page'},
]

/**
 * The page state. With no setting a page is not launched, so nothing goes
 * live by default; the retired "Hidden page" switch still means Hidden.
 * The website reads the same rule (new-work-site/src/lib/content/project-page.ts).
 */
export function projectPage(value: unknown): ProjectPage {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  if (record.pageStatus === 'notYet' || record.pageStatus === 'byLink' || record.pageStatus === 'live') return record.pageStatus
  return record.unlisted === true ? 'byLink' : 'notYet'
}

/** Page sections and credits only count once the page is on the website. */
export const pageIsOn = (value: unknown) => projectPage(value) !== 'notYet'
