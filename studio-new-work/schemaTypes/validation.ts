import {pageIsOn} from './projectPage'
import {
  PUBLIC_MEDIA_BLOCK_TYPES,
  VIMEO_ID_PATTERN,
  YOUTUBE_ID_PATTERN,
  idsAgreeWithWatchUrl,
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
    problems.push('add a Sanity cover poster')
  }

  if (cover && !isNonEmptyString(cover.alt) && cover.decorative !== true) {
    problems.push('describe the cover picture, or mark it decorative')
  }

  if (!feature && !blocks.some((block) => isRecord(block) && PUBLIC_MEDIA_BLOCK_TYPES.has(String(block._type)))) {
    problems.push('add at least one public media block')
  }

  blocks.forEach((block, index) => {
    if (!isRecord(block)) return
    const label = `${String(block._type ?? 'media')} block ${index + 1}`

    if (['heroImage', 'fullBleedImage', 'containedImage'].includes(String(block._type))) {
      if (!hasAssetReference(block.image) && !hasDocumentReference(block.mediaItem)) problems.push(`${label} needs an image`)
      if (!hasDocumentReference(block.mediaItem) && !isNonEmptyString(block.alt) && block.decorative !== true) {
        problems.push(`${label} needs a description, or mark it decorative`)
      }
    }

    if (block._type === 'imagePair') {
      ;['left', 'right'].forEach((side) => {
        const item = isRecord(block[side]) ? block[side] : undefined
        if (!item || (!hasAssetReference(item.image) && !hasDocumentReference(item.mediaItem))) problems.push(`${label} needs its ${side} image`)
        if (item && !hasDocumentReference(item.mediaItem) && !isNonEmptyString(item.alt) && item.decorative !== true) {
          problems.push(`${label} ${side} picture needs a description, or mark it decorative`)
        }
      })
    }

    if (block._type === 'imageGrid') {
      const images = Array.isArray(block.images) ? block.images : []
      images.forEach((item, imageIndex) => {
        if (!isRecord(item) || (!hasAssetReference(item.image) && !hasDocumentReference(item.mediaItem))) {
          problems.push(`${label} image ${imageIndex + 1} is missing`)
          return
        }
        if (!hasDocumentReference(item.mediaItem) && !isNonEmptyString(item.alt) && item.decorative !== true) {
          problems.push(`${label} picture ${imageIndex + 1} needs a description, or mark it decorative`)
        }
      })
    }

    if (['heroVideo', 'video', 'shortLoop'].includes(String(block._type))) {
      if (!hasAssetReference(block.poster) && !hasDocumentReference(block.mediaItem)) problems.push(`${label} needs a poster`)
      const hasHostedSource = isPlayableVideoAssetReference(block.source)
      const hasRemoteSource =
        isApprovedWatchUrl(block.externalUrl) ||
        isApprovedHostedMediaUrl(block.remoteSource) ||
        isNonEmptyString(block.vimeoId) ||
        isNonEmptyString(block.youtubeId)
      if (!hasDocumentReference(block.mediaItem) && !hasHostedSource && !hasRemoteSource) problems.push(`${label} needs a hosted or approved remote source`)
      if (isNonEmptyString(block.remoteSource) && !isApprovedHostedMediaUrl(block.remoteSource)) {
        problems.push(`${label} has an unapproved hosted source URL`)
      }
      if (isNonEmptyString(block.externalUrl) && !isApprovedWatchUrl(block.externalUrl)) {
        problems.push(`${label} has an unapproved watch URL`)
      }
      if (isNonEmptyString(block.vimeoId) && !VIMEO_ID_PATTERN.test(block.vimeoId)) {
        problems.push(`${label} has an invalid Vimeo ID`)
      }
      if (isNonEmptyString(block.youtubeId) && !YOUTUBE_ID_PATTERN.test(block.youtubeId)) {
        problems.push(`${label} has an invalid YouTube ID`)
      }
      if (!idsAgreeWithWatchUrl(block.externalUrl, block.vimeoId, block.youtubeId)) {
        problems.push(`${label} watch URL and provider ID do not match`)
      }
      if (block.captionsFile !== undefined && !isWebVttAssetReference(block.captionsFile)) {
        problems.push(`${label} captions must be a WebVTT file`)
      }
    }

    if (block._type === 'shortLoop' && !isNonEmptyString(block.alt) && block.decorative !== true) {
      problems.push(`${label} needs an accessible description or an explicit decorative setting`)
    }
  })

  return problems.length === 0
    ? true
    : `This Work cannot be public yet: ${problems.join('; ')}.`
}


export function warningForMissing(value: unknown, label: string): true | string {
  if (Array.isArray(value)) return value.length > 0 ? true : `${label} is recommended before publication.`
  return isNonEmptyString(value) ? true : `${label} is recommended before publication.`
}
