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

export type ReadinessItem = {
  /** What to do, starting with a verb. */
  text: string
  /** The form tab where it is done, when it is done in this Project. */
  tab?: 'card' | 'page' | 'publishing'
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
  const feature = value.template === 'feature'
  const items: ReadinessItem[] = []
  const plural = (count: number) => (count === 1 ? '' : 's')

  if (!published.size && !unpublished.size) items.push({text: 'Link an Asset (Asset library → By project → this project → +)'})
  if (unpublished.size) items.push({text: `Publish ${unpublished.size} linked Asset${plural(unpublished.size)}`})
  if (incomplete) items.push({text: `Finish ${incomplete} linked Asset${plural(incomplete)} (media plus an accessibility description)`})
  if (!poster || !isRecord(poster.asset)) items.push({text: 'Add a cover image', tab: 'card'})
  else if (cover.decorative !== true && !(typeof cover.alt === 'string' && cover.alt.trim())) items.push({text: 'Describe the cover image', tab: 'card'})
  // Feature Projects have no page, so their page sections are never checked.
  if (!feature) {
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
  if (value.editorialStatus !== 'approved') items.push({text: 'Choose Approved for website', tab: 'publishing'})
  return items
}

const TAB_NAMES = {card: 'Work-page card', page: 'Project page', publishing: 'Approval & publishing'} as const

/** The same list as one sentence, for the validation warning. */
export function projectReadinessMessage(items: ReadinessItem[]): string {
  const parts = items.map(({text, tab}) => {
    const sentence = text.charAt(0).toLowerCase() + text.slice(1)
    return tab ? `${sentence} (${TAB_NAMES[tab]})` : sentence
  })
  return `Before this can appear on the website: ${parts.join('; ')}. Then click Publish.`
}

export {TAB_NAMES as READINESS_TAB_NAMES}
