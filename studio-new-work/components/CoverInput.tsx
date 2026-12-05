import {CheckmarkIcon} from '@sanity/icons/Checkmark'
import {Box, Card, Flex, Stack, Text} from '@sanity/ui'
import {useEffect, useState} from 'react'
import {set, setIfMissing, useClient, useFormValue, type ObjectInputProps} from 'sanity'
import styled from 'styled-components'
import {SANITY_API_VERSION} from '../sanity.constants'

type Photo = {_id: string; asset: string; url: string; alt?: string; hotspot?: unknown; crop?: unknown}
type Cover = {poster?: {asset?: {_ref?: string}}; alt?: string}

const PHOTOS_QUERY = `*[_type == "mediaItem" && kind == "image" && project._ref == $projectId && defined(image.asset)]
  | order(projectOrder asc){_id, "asset": image.asset._ref, "url": image.asset->url, alt, "hotspot": image.hotspot, "crop": image.crop}`

const Strip = styled.div`
  display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px;
  button { position: relative; flex: none; padding: 0; border: 0; background: none; cursor: pointer; border-radius: 3px; }
  button:focus-visible { outline: 2px solid var(--card-focus-ring-color, #2276fc); outline-offset: 2px; }
  img { width: 64px; height: 80px; object-fit: cover; display: block; border-radius: 3px; }
  .chosen img { outline: 3px solid var(--card-badge-primary-dot-color, #2276fc); outline-offset: -3px; }
  .tick { position: absolute; top: 4px; right: 4px; width: 18px; height: 18px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: var(--card-badge-primary-dot-color, #2276fc); }
`

/** The cover, chosen from the Project's own photos; uploading stays possible below. */
export function CoverInput(props: ObjectInputProps) {
  const client = useClient({apiVersion: SANITY_API_VERSION})
  const projectId = String(useFormValue(['_id']) ?? '').replace(/^drafts\./u, '')
  const value = props.value as Cover | undefined
  const [photos, setPhotos] = useState<Photo[]>([])

  useEffect(() => {
    if (!projectId) return
    let active = true
    client.fetch<Photo[]>(PHOTOS_QUERY, {projectId}).then((rows) => {
      if (!active) return
      // One tile per picture, the draft winning over its published version.
      const byId = new Map<string, Photo>()
      for (const row of rows) {
        const id = row._id.replace(/^drafts\./u, '')
        if (row._id !== id || !byId.has(id)) byId.set(id, row)
      }
      setPhotos([...byId.values()])
    }).catch(() => undefined)
    return () => { active = false }
  }, [client, projectId])

  const choose = (photo: Photo) => {
    const poster = {
      _type: 'image',
      asset: {_type: 'reference', _ref: photo.asset},
      ...(photo.hotspot ? {hotspot: photo.hotspot} : {}),
      ...(photo.crop ? {crop: photo.crop} : {}),
    }
    const patches = [setIfMissing({}), set(poster, ['poster'])]
    if (!value?.alt?.trim() && photo.alt) patches.push(set(photo.alt, ['alt']))
    props.onChange(patches)
  }

  const chosen = value?.poster?.asset?._ref
  return (
    <Stack gap={4}>
      <Card padding={3} radius={2} tone="transparent" border>
        <Stack gap={3}>
          <Text size={1} weight="medium">Choose the cover from this Project’s photos</Text>
          {photos.length ? (
            <Strip>
              {photos.map((photo) => (
                <button
                  key={photo._id}
                  type="button"
                  className={photo.asset === chosen ? 'chosen' : undefined}
                  aria-pressed={photo.asset === chosen}
                  aria-label={`Use ${photo.alt || 'this photo'} as the cover`}
                  title={photo.alt}
                  onClick={() => choose(photo)}
                >
                  <img src={`${photo.url}?h=160&auto=format`} alt="" />
                  {photo.asset === chosen ? <span className="tick"><CheckmarkIcon /></span> : null}
                </button>
              ))}
            </Strip>
          ) : (
            <Flex><Box><Text size={1} muted>Add photos in the Photos & films tab, then pick one here. Or upload a picture below.</Text></Box></Flex>
          )}
        </Stack>
      </Card>
      {props.renderDefault(props)}
    </Stack>
  )
}
