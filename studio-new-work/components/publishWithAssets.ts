import {useEffect, useState} from 'react'
import {useClient, type DocumentActionComponent, type DocumentActionProps, type SanityClient} from 'sanity'
import {SANITY_API_VERSION} from '../sanity.constants'

/** A Project's Assets with unpublished changes, and whether each is ready to publish. */
const DRAFT_ASSETS_QUERY = `*[_type == "mediaItem" && project._ref == $projectId && _id in path("drafts.**")]{
  _id,
  "ready": defined(title) && defined(slug.current) && select(
    kind == "image" => defined(image.asset),
    kind == "video" => defined(poster.asset) && (defined(videoFile.asset) || defined(videoUrl)),
    kind == "file" => defined(file.asset),
    false
  ) && (kind == "file" || decorative == true || length(coalesce(alt, "")) > 0)
}`

type DraftAsset = {_id: string; ready: boolean}

const publishedId = (id: string) => id.replace(/^drafts\./u, '')

/** Publish every ready Asset draft of a Project. Unfinished ones stay drafts. */
export async function publishProjectAssets(client: SanityClient, projectId: string): Promise<number> {
  const drafts = await client.withConfig({perspective: 'raw'}).fetch<DraftAsset[]>(DRAFT_ASSETS_QUERY, {projectId: publishedId(projectId)})
  const ready = drafts.filter((asset) => asset.ready)
  if (ready.length) {
    await client.action(ready.map((asset) => ({
      actionType: 'sanity.action.document.publish' as const,
      draftId: asset._id,
      publishedId: publishedId(asset._id),
    })))
  }
  return ready.length
}

/** The Project's Asset drafts, kept current. */
function useDraftAssets(projectId: string): DraftAsset[] {
  const client = useClient({apiVersion: SANITY_API_VERSION}).withConfig({perspective: 'raw'})
  const [drafts, setDrafts] = useState<DraftAsset[]>([])
  useEffect(() => {
    const id = publishedId(projectId)
    const load = () => client.fetch<DraftAsset[]>(DRAFT_ASSETS_QUERY, {projectId: id}).then(setDrafts).catch(() => setDrafts([]))
    void load()
    let timer: ReturnType<typeof setTimeout> | undefined
    const subscription = client
      .listen(`*[_type == "mediaItem" && project._ref == $projectId]`, {projectId: id}, {includeResult: false, visibility: 'query'})
      .subscribe(() => {
        clearTimeout(timer)
        timer = setTimeout(load, 400)
      })
    return () => {
      clearTimeout(timer)
      subscription.unsubscribe()
    }
  }, [client, projectId])
  return drafts
}

const media = (count: number) => (count === 1 ? '1 photo or film' : `${count} photos and films`)

/**
 * The Project's Publish button, which also publishes its finished photos and
 * films, so a Project never goes out with an Asset left behind.
 */
export function withProjectAssets(original: DocumentActionComponent): DocumentActionComponent {
  function PublishWithAssets(props: DocumentActionProps) {
    const result = original(props)
    const client = useClient({apiVersion: SANITY_API_VERSION})
    const drafts = useDraftAssets(props.id)
    const ready = drafts.filter((asset) => asset.ready).length
    if (!result || ready === 0) return result

    if (props.draft) {
      return {
        ...result,
        label: `Publish with ${media(ready)}`,
        onHandle: async () => {
          await publishProjectAssets(client, props.id)
          result.onHandle?.()
        },
      }
    }
    // Only the photos and films have changes.
    return {
      ...result,
      label: `Publish ${media(ready)}`,
      disabled: false,
      title: undefined,
      onHandle: async () => {
        await publishProjectAssets(client, props.id)
        props.onComplete()
      },
    }
  }
  PublishWithAssets.action = original.action
  PublishWithAssets.displayName = 'PublishWithAssets'
  return PublishWithAssets
}
