import {PlayIcon} from '@sanity/icons/Play'
import {Box, Card, Flex, Stack, Text} from '@sanity/ui'
import {useEffect, useState} from 'react'
import {useClient, useFormValue, type ArrayOfObjectsInputProps} from 'sanity'
import styled from 'styled-components'
import {SANITY_API_VERSION} from '../sanity.constants'

type Ref = {_ref?: string}
type Picture = {asset?: Ref}
type Item = {_key?: string; image?: Picture; mediaItem?: Ref}
type Block = Item & {
  _key: string
  _type: string
  poster?: Picture
  left?: Item
  right?: Item
  images?: Item[]
}

const VIDEO_TYPES = new Set(['heroVideo', 'video', 'shortLoop'])
const TEXT_TYPES = new Set(['textNote', 'caption'])
/** The website shows the opening image or film plus this many more (new-work-site project-layout). */
const MEDIA_LIMIT = 6

const LABELS: Record<string, string> = {
  heroImage: 'Hero image', heroVideo: 'Hero video', fullBleedImage: 'Full-bleed', containedImage: 'Contained',
  imagePair: 'Pair', imageGrid: 'Grid', video: 'Video', shortLoop: 'Loop', textNote: 'Text', caption: 'Caption',
}

/** The pictures a section holds: an image or poster, or an Asset chosen from the library. */
function picturesOf(block: Block): Array<Item & {_key: string}> {
  if (block._type === 'imagePair') return [{...block.left, _key: 'left'}, {...block.right, _key: 'right'}]
  if (block._type === 'imageGrid') return (block.images ?? []).map((item, at) => ({...item, _key: item._key ?? `image-${at}`}))
  if (VIDEO_TYPES.has(block._type)) return [{_key: 'poster', image: block.poster, mediaItem: block.mediaItem}]
  if (TEXT_TYPES.has(block._type)) return []
  return [{_key: 'image', image: block.image, mediaItem: block.mediaItem}]
}

/** How many of each section's pictures the website shows, following its own rule. */
function shownCounts(blocks: Block[]): number[] {
  let remaining = MEDIA_LIMIT
  const shown = blocks.map(() => 0)
  blocks.forEach((block, index) => {
    if (!VIDEO_TYPES.has(block._type) || remaining < 1) return
    shown[index] = 1
    remaining -= 1
  })
  blocks.forEach((block, index) => {
    if (TEXT_TYPES.has(block._type) || VIDEO_TYPES.has(block._type)) return
    const weight = picturesOf(block).length
    if (weight <= remaining) {
      shown[index] = weight
      remaining -= weight
    } else if (block._type === 'imageGrid' && remaining > 0) {
      shown[index] = remaining
      remaining = 0
    }
  })
  return shown
}

const Strip = styled.div`
  display: flex; gap: 10px; overflow-x: auto; padding: 12px; background: #f3f0e8; border-radius: 3px;
  figure { margin: 0; display: grid; gap: 6px; flex: none; }
  figcaption { font-size: 11px; color: #6b6d63; white-space: nowrap; }
  .frames { display: flex; gap: 3px; height: 72px; }
  .frame { position: relative; height: 100%; background: #dcd8cc; border-radius: 2px; overflow: hidden; }
  .frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .play { position: absolute; inset: 0; display: grid; place-items: center; color: #fff; font-size: 20px; }
  .text { width: 64px; padding: 8px; display: grid; gap: 5px; align-content: start; }
  .text span { height: 3px; background: #b9b5aa; border-radius: 2px; }
  .hidden { opacity: .35; }
`

/** The page's sections as a small strip of their own pictures, in page order. */
export function PageOutlineInput(props: ArrayOfObjectsInputProps) {
  const client = useClient({apiVersion: SANITY_API_VERSION})
  const formId = useFormValue(['_id']) as string | undefined
  const projectId = formId?.replace(/^drafts\./u, '')
  const blocks = (props.value ?? []) as unknown as Block[]
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [opening, setOpening] = useState<string | undefined>()

  const imageRefs = blocks.flatMap(picturesOf).map((item) => item.image?.asset?._ref).filter(Boolean) as string[]
  const assetRefs = blocks.flatMap(picturesOf).map((item) => item.mediaItem?._ref).filter(Boolean) as string[]
  const key = [...imageRefs, ...assetRefs].join(' ')

  useEffect(() => {
    let current = true
    client.fetch<{images: Array<{_id: string; url: string}>; assets: Array<{_id: string; url?: string}>; opening?: string}>(`{
      "images": *[_id in $imageRefs]{_id, url},
      "assets": *[_id in $assetRefs]{_id, "url": select(kind == "video" => poster.asset->url, image.asset->url)},
      "opening": *[_type == "mediaItem" && project._ref == $projectId] | order(projectOrder asc)[0]{"url": select(kind == "video" => poster.asset->url, image.asset->url)}.url
    }`, {imageRefs, assetRefs, projectId: projectId ?? ''})
      .then((result) => {
        if (!current) return
        setUrls(Object.fromEntries([...result.images, ...result.assets].filter((row) => row.url).map((row) => [row._id, row.url!])))
        setOpening(result.opening)
      })
      .catch(() => undefined)
    return () => { current = false }
    // The refs list is summarised by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, key, projectId])

  const shown = shownCounts(blocks)
  const thumb = (url?: string) => url ? <img src={`${url}?h=144&auto=format`} alt="" /> : null
  const frameWidth = (type: string) => type === 'fullBleedImage' || type === 'heroImage' || VIDEO_TYPES.has(type) ? 128 : type === 'containedImage' ? 84 : 54

  return (
    <Stack gap={3}>
      <Card padding={0} radius={2} border>
        <Strip aria-label="Page outline">
          <figure>
            <div className="frames"><div className="frame" style={{width: 58}}>{thumb(opening)}</div></div>
            <figcaption>Opening</figcaption>
          </figure>
          {blocks.map((block, index) => {
            const pictures = picturesOf(block)
            return (
              <figure key={block._key}>
                <div className="frames">
                  {TEXT_TYPES.has(block._type) ? (
                    <div className="frame text"><span /><span /><span style={{width: '60%'}} /></div>
                  ) : pictures.map((item, at) => {
                    const ref = item.image?.asset?._ref ?? item.mediaItem?._ref
                    return (
                      <div key={item._key} className={`frame${at >= shown[index] ? ' hidden' : ''}`} style={{width: frameWidth(block._type)}}>
                        {thumb(ref ? urls[ref] : undefined)}
                        {VIDEO_TYPES.has(block._type) ? <span className="play"><PlayIcon /></span> : null}
                      </div>
                    )
                  })}
                </div>
                <figcaption>{`${index + 1} · ${LABELS[block._type] ?? block._type}`}</figcaption>
              </figure>
            )
          })}
          {blocks.length === 0 ? (
            <Flex align="center"><Box paddingX={2}><Text size={1} muted>Add sections below to build the page.</Text></Box></Flex>
          ) : null}
        </Strip>
      </Card>
      <Text size={1} muted>The page in order. Faded pictures are past the {MEDIA_LIMIT} the page shows after its opening image.</Text>
      {props.renderDefault(props)}
    </Stack>
  )
}
