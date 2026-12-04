import {useEffect, useState} from 'react'
import {useClient, type DocumentActionComponent} from 'sanity'
import {SANITY_API_VERSION} from '../sanity.constants'

/**
 * Titles of this Project's Assets that the Work page shows. Deleting or
 * unpublishing the Project would leave those cards without a destination and
 * stop the website build, so the actions wait until they are moved.
 */
function useWorkPageAssets(projectId: string): string[] {
  const client = useClient({apiVersion: SANITY_API_VERSION})
  const [titles, setTitles] = useState<string[]>([])
  useEffect(() => {
    let current = true
    const id = projectId.replace(/^drafts\./u, '')
    client
      .fetch<string[]>(
        `array::unique(*[_type == "mediaItem" && project._ref == $id && (
          _id in *[_id in ["workPage", "drafts.workPage"]].gallery[].asset._ref ||
          _id in *[_id in ["workPage", "drafts.workPage"]].behindTheScenes[].asset._ref
        )].title)`,
        {id},
      )
      .then((result) => { if (current) setTitles(result) })
      .catch(() => { if (current) setTitles([]) })
    return () => { current = false }
  }, [client, projectId])
  return titles
}

export function guardWorkPageAssets(original: DocumentActionComponent): DocumentActionComponent {
  const Guarded: DocumentActionComponent = (props) => {
    const description = original(props)
    const titles = useWorkPageAssets(props.id)
    if (!description || titles.length === 0) return description
    const named = titles.slice(0, 3).map((title) => `"${title}"`).join(', ')
    return {
      ...description,
      disabled: true,
      title: `On the Work page: ${named}${titles.length > 3 ? ` and ${titles.length - 3} more` : ''}. Remove ${titles.length === 1 ? 'it' : 'them'} from the Front gallery or Behind the scenes first, or link ${titles.length === 1 ? 'it' : 'them'} to another Project.`,
    }
  }
  Guarded.action = original.action
  Guarded.displayName = `Guarded(${original.displayName || original.action || 'action'})`
  return Guarded
}
