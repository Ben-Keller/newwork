import {pageIsOn} from './projectPage'
import {
  PUBLIC_MEDIA_BLOCK_TYPES,
  isApprovedHostedMediaUrl,
  isApprovedWatchUrl,
  isNonEmptyString,
  isRecord,
  parsedHttpsUrl,
  type UnknownRecord,
} from '../shared/content-policy'

export {
  PUBLIC_MEDIA_BLOCK_TYPES,
  isApprovedHostedMediaUrl,
  isApprovedWatchUrl,
  isNonEmptyString,
  isRecord,
}
export type {UnknownRecord}

export function wordCount(value: unknown): number {
  if (!isNonEmptyString(value)) return 0
  return value.trim().split(/\s+/u).length
}

export function isHttpsUrl(value: unknown): boolean {
  return Boolean(parsedHttpsUrl(value))
}

/** Backwards-compatible union for generic media fields. Prefer the specific validators above. */
export function isApprovedMediaUrl(value: unknown): boolean {
  return isApprovedWatchUrl(value) || isApprovedHostedMediaUrl(value)
}

export function isWebVttAssetReference(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.asset) || !isNonEmptyString(value.asset._ref)) return false
  return /-vtt$/iu.test(value.asset._ref)
}

export function isPlayableVideoAssetReference(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.asset) || !isNonEmptyString(value.asset._ref)) return false
  return /-(?:mp4|webm)$/iu.test(value.asset._ref)
}

export function isBrandFileAssetReference(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.asset) || !isNonEmptyString(value.asset._ref)) return false
  return /-(?:png|svg)$/iu.test(value.asset._ref)
}

export function hasAssetReference(value: unknown): boolean {
  if (!isRecord(value)) return false
  const asset = value.asset
  return isRecord(asset) && isNonEmptyString(asset._ref)
}

export function hasDocumentReference(value: unknown): boolean {
  return isRecord(value) && isNonEmptyString(value._ref)
}

export function hasMediaSource(value: unknown): boolean {
  if (!isRecord(value)) return false
  return (
    hasAssetReference(value.image) ||
    hasAssetReference(value.file) ||
    hasAssetReference(value) ||
    isNonEmptyString(value.remoteUrl) ||
    isNonEmptyString(value.remotePlayerId)
  )
}

export function documentIsVisible(context: {document?: unknown; path?: unknown}): boolean {
  if (!isRecord(context.document)) return false
  if (context.document._type === 'work') {
    // Publishing a Project puts it on the website, except the sections of a
    // page that is not launched yet: that page is not built.
    const inPage = Array.isArray(context.path) && context.path[0] === 'contentBlocks'
    return !(inPage && !pageIsOn(context.document))
  }
  return true
}

export function workPublicationError(value: unknown): true | string {
  if (!isRecord(value)) return true
  // Publishing a Project puts it on the website, so these always apply.

  const problems: string[] = []
  const cover = isRecord(value.cover) ? value.cover : undefined
  // A page that is not launched yet is not built, so its sections can be
  // worked on freely: they only count once the page goes on the website.
  const feature = !pageIsOn(value)
  const blocks = !feature && Array.isArray(value.contentBlocks) ? value.contentBlocks : []

  if (!cover || !hasAssetReference(cover.poster)) {
    problems.push('add a cover picture')
  }

  if (cover && !isNonEmptyString(cover.alt) && cover.decorative !== true) {
    problems.push('describe the cover picture, or mark it decorative')
  }

  if (!feature && !blocks.some((block) => isRecord(block) && PUBLIC_MEDIA_BLOCK_TYPES.has(String(block._type)))) {
    problems.push('add at least one public media block')
  }

  blocks.forEach((block, index) => {
    if (!isRecord(block) || block._type === 'textNote') return
    const label = `section ${index + 1}`
    if (block._type === 'imageGrid') {
      const images = Array.isArray(block.images) ? block.images : []
      images.forEach((item, at) => {
        if (!isRecord(item) || !hasDocumentReference(item.mediaItem)) problems.push(`choose photo ${at + 1} in ${label}`)
      })
      return
    }
    const what = block._type === 'containedImage' ? 'photo' : block._type === 'shortLoop' ? 'loop' : 'film'
    if (!hasDocumentReference(block.mediaItem)) problems.push(`choose the ${what} in ${label}`)
  })

  return problems.length === 0
    ? true
    : `This Project cannot be published yet: ${problems.join('; ')}.`
}


export function warningForMissing(value: unknown, label: string): true | string {
  if (Array.isArray(value)) return value.length > 0 ? true : `${label} is recommended before publication.`
  return isNonEmptyString(value) ? true : `${label} is recommended before publication.`
}
