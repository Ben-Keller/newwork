import {useSyncExternalStore} from 'react'
import {WEBSITE_URL} from '../website'

/** When the live website was last built, and the newest content it includes. */
export type Release = {builtAt: string; contentUpdatedAt: string}
type State = {release: Release | null; failed: boolean}

let state: State = {release: null, failed: false}
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

async function check() {
  try {
    const response = await fetch(`${WEBSITE_URL}release-info.json?check=${Date.now()}`, {cache: 'no-store'})
    if (!response.ok) throw new Error('Website status unavailable')
    const value = (await response.json()) as Release
    if (!value.builtAt || !value.contentUpdatedAt) throw new Error('Website status unavailable')
    state = {release: value, failed: false}
  } catch {
    state = {...state, failed: true}
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!timer) {
    void check()
    timer = setInterval(() => void check(), 60000)
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size && timer) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

/** The live website's last update, shared by everything that shows it and checked every minute. */
export function useWebsiteRelease(): State {
  return useSyncExternalStore(subscribe, () => state)
}

/** Whether a document published at `updatedAt` is still waiting for the website to rebuild. */
export const awaitingWebsite = (release: Release | null, updatedAt: string | undefined) =>
  Boolean(release && updatedAt && updatedAt > release.contentUpdatedAt)
