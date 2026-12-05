import {pageIsOn} from './projectPage'
import {collectBlockingSafetyFlags, describeFlagLocations, hasAssetReference, isRecord} from './validation'

/**
 * Everything that keeps a Project off the website, in plain language. Shared
 * by the Project's validation warning and the checklist at the top of the
 * Project form, so both always say the same thing.
 */

/** The linked Assets, drafts included. `$workId` is the published Project id. */
export const READINESS_ASSETS_QUERY = `*[_type == "mediaItem" && project._ref == $workId]{
  _id,
  "complete": select(
    kind == "image" => defined(image.asset),
    kind == "video" => defined(poster.asset) && (defined(videoFile.asset) || defined(videoUrl)),
    kind == "file" => defined(file.asset),
    false
  ) && (kind == "file" || decorative == true || length(coalesce(alt, "")) > 0)
}`

export type ReadinessAsset = {_id: string; complete: boolean}

/**
 * One row per Asset, its draft winning: a new Project's films are often still
 * drafts, and publishing the Project publishes them with it. Fetch with the
 * raw perspective so drafts are included at all.
 */
export function latestAssets<T extends {_id: string}>(rows: T[]): T[] {
  const byId = new Map<string, T>()
  for (const row of rows) {
    const id = row._id.replace(/^drafts\./u, '')
    if (row._id !== id || !byId.has(id)) byId.set(id, row)
  }
  return [...byId.values()]
}

export type ReadinessItem = {
  /** What to do, starting with a verb. */
  text: string
  /** The form tab where it is done, when it is done in this Project. */
  tab?: 'media' | 'card' | 'page'
}

const PAGE_MEDIA_TYPES = new Set(['heroImage', 'heroVideo', 'fullBleedImage', 'containedImage', 'imagePair', 'imageGrid', 'video', 'shortLoop'])

export function projectReadinessItems(value: unknown, assets: ReadinessAsset[]): ReadinessItem[] {
  if (!isRecord(value)) return []
  // Only published Assets count, because the website reads published content.
  const published = new Set(assets.filter((a) => !a._id.startsWith('drafts.')).map((a) => a._id))
  const unpublished = new Set(assets.filter((a) => a._id.startsWith('drafts.')).map((a) => a._id.replace(/^drafts\./u, ''))
    .filter((id) => !published.has(id)))
  const incomplete = assets.filter((a) => !a.complete).length
  const cover = isRecord(value.cover) ? value.cover : {}
  const poster = isRecord(cover.poster) ? cover.poster : undefined
  const blocks = Array.isArray(value.contentBlocks) ? value.contentBlocks : []
  // A page that is not launched yet needs no sections: cards open a pop-up.
  const feature = !pageIsOn(value)
  const items: ReadinessItem[] = []
  const media = (count: number) => (count === 1 ? '1 photo or film' : `${count} photos and films`)

  if (!published.size && !unpublished.size) items.push({text: 'Add a photo or film', tab: 'media'})
  if (unpublished.size) items.push({text: `Publish ${media(unpublished.size)} (Publish does this with the Project)`, tab: 'media'})
  if (incomplete) items.push({text: `Describe ${media(incomplete)}`, tab: 'media'})
  if (!poster || !isRecord(poster.asset)) items.push({text: 'Add a cover image', tab: 'card'})
  else if (cover.decorative !== true && !(typeof cover.alt === 'string' && cover.alt.trim())) items.push({text: 'Describe the cover image', tab: 'card'})
  if (!feature) {
    if (value.template !== 'video' && value.template !== 'photo') items.push({text: 'Choose a page layout: Video or Photo', tab: 'page'})
    if (!blocks.some((block) => isRecord(block) && PAGE_MEDIA_TYPES.has(String(block._type)))) {
      items.push({text: 'Add an image or video section', tab: 'page'})
    }
    blocks.forEach((block, index) => {
      if (!isRecord(block) || !['heroVideo', 'video', 'shortLoop'].includes(String(block._type))) return
      if (!hasAssetReference(block.poster) && !isRecord(block.mediaItem)) {
        items.push({text: `Add a poster to the film in section ${index + 1}`, tab: 'page'})
      }
    })
  }
  const flags = collectBlockingSafetyFlags({
    ...value,
    ...(feature ? {contentBlocks: []} : {}),
    needsReview: false,
    cover: {...cover, focalPoint: undefined},
  })
  if (flags.length) items.push({text: `Untick the boxes under "Review required" on ${describeFlagLocations(flags)}`})
  return items
}

const TAB_NAMES = {media: 'Photos & films', card: 'Cover', page: 'Project page'} as const

/** The same list as one sentence, for the validation warning. */
export function projectReadinessMessage(items: ReadinessItem[]): string {
  const parts = items.map(({text, tab}) => {
    const sentence = text.charAt(0).toLowerCase() + text.slice(1)
    return tab ? `${sentence} (${TAB_NAMES[tab]})` : sentence
  })
  return `Before this can appear on the website: ${parts.join('; ')}. Then click Publish.`
}

export {TAB_NAMES as READINESS_TAB_NAMES}
