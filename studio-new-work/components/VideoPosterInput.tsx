import {ImageIcon} from '@sanity/icons/Image'
import {Button, Flex, Stack, Text} from '@sanity/ui'
import {useState, type ComponentType} from 'react'
import {set, useClient, useFormValue, type ObjectInputProps} from 'sanity'
import {SANITY_API_VERSION} from '../sanity.constants'

/** The largest still a Vimeo or YouTube film offers, or undefined for other links. */
async function thumbnailFor(url: string): Promise<string | undefined> {
  const youtube = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/iu.exec(url)?.[1]
  if (youtube) {
    for (const size of ['maxresdefault', 'sddefault', 'hqdefault']) {
      const candidate = `https://i.ytimg.com/vi/${youtube}/${size}.jpg`
      const response = await fetch(candidate, {method: 'HEAD'}).catch(() => undefined)
      if (response?.ok) return candidate
    }
    return undefined
  }
  if (/vimeo\.com\//iu.test(url)) {
    const response = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}&width=1920`)
    if (!response.ok) return undefined
    const data = (await response.json()) as {thumbnail_url?: string}
    return data.thumbnail_url?.replace(/-d_\d+(?:x\d+)?/u, '-d_1920')
  }
  return undefined
}

/**
 * A film's poster, with a button that takes the still from its Vimeo or
 * YouTube link (the sibling field `urlField`), so a poster rarely has to be
 * found and uploaded by hand.
 */
export function videoPosterInput(urlField: string): ComponentType<ObjectInputProps> {
  function VideoPosterInput(props: ObjectInputProps) {
    return <PosterWithStill {...props} urlField={urlField} />
  }
  VideoPosterInput.displayName = `VideoPosterInput(${urlField})`
  return VideoPosterInput
}

function PosterWithStill(props: ObjectInputProps & {urlField: string}) {
  const client = useClient({apiVersion: SANITY_API_VERSION})
  const videoUrl = useFormValue([...props.path.slice(0, -1), props.urlField])
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const hasPoster = Boolean((props.value as {asset?: unknown} | undefined)?.asset)
  const url = typeof videoUrl === 'string' ? videoUrl : ''

  const takeStill = async () => {
    setState('busy')
    try {
      const still = url ? await thumbnailFor(url) : undefined
      if (!still) throw new Error('No still found')
      const blob = await fetch(still).then((response) => response.blob())
      const asset = await client.assets.upload('image', blob, {filename: 'video-poster.jpg'})
      props.onChange(set({_type: 'image', asset: {_type: 'reference', _ref: asset._id}}))
      setState('idle')
    } catch {
      setState('failed')
    }
  }

  return (
    <Stack gap={3}>
      {props.renderDefault(props)}
      {url ? (
        <Flex align="center" gap={3} wrap="wrap">
          <Button
            icon={ImageIcon}
            mode="ghost"
            fontSize={1}
            padding={2}
            text={hasPoster ? 'Replace with the film’s own still' : 'Use the film’s own still'}
            loading={state === 'busy'}
            onClick={() => void takeStill()}
          />
          {state === 'failed' ? <Text size={1} muted>No still could be found for this link. Upload one instead.</Text> : null}
        </Flex>
      ) : null}
    </Stack>
  )
}
