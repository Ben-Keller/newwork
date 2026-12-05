import {useEffect, useState} from 'react'
import {useClient, type PreviewProps} from 'sanity'
import {SANITY_API_VERSION} from '../sanity.constants'

type ProjectPreviewProps = PreviewProps & {projectId?: string}
type Thumbnail = {_type: 'image'; asset: {_type: 'reference'; _ref: string}}

/** The first linked photo or film still, for Projects that have no cover yet. */
function useFirstAssetThumbnail(projectId: string | undefined, enabled: boolean): Thumbnail | undefined {
  const client = useClient({apiVersion: SANITY_API_VERSION})
  const [thumbnail, setThumbnail] = useState<Thumbnail>()
  useEffect(() => {
    if (!enabled || !projectId) return undefined
    let current = true
    client
      .fetch<string | null>(
        `*[_type == "mediaItem" && project._ref == $id && kind in ["image", "video"] && defined(coalesce(image.asset, poster.asset))]
          | order(coalesce(projectOrder, 9999) asc, _createdAt asc)[0].coalesce(image.asset._ref, poster.asset._ref)`,
        {id: projectId.replace(/^drafts\./u, '')},
      )
      .then((ref) => {
        if (current && ref) setThumbnail({_type: 'image', asset: {_type: 'reference', _ref: ref}})
      })
      .catch(() => undefined)
    return () => { current = false }
  }, [client, enabled, projectId])
  return thumbnail
}

export function ProjectPreview(props: ProjectPreviewProps) {
  const thumbnail = useFirstAssetThumbnail(props.projectId, !props.media)
  return props.renderDefault({...props, media: props.media || thumbnail})
}
