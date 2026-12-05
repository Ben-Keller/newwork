import type {LayoutProps} from 'sanity'

/**
 * Website content used to live at /structure/…; it is now /content/….
 * Old links and bookmarks are sent to the same place at the new address.
 */
export function RedirectOldPaths(props: LayoutProps) {
  if (typeof window !== 'undefined') {
    const {pathname, search, hash} = window.location
    const old = /^\/structure(?=\/|$)/u.exec(pathname)
    if (old) {
      window.location.replace(`/content${pathname.slice(old[0].length)}${search}${hash}`)
      return null
    }
  }
  return props.renderDefault(props)
}
