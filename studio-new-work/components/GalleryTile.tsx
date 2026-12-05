import {Badge, Box, Stack, Text} from '@sanity/ui'
import {useEffect, useState, type ComponentType} from 'react'
import {useClient, useFormValue, type ObjectItemProps} from 'sanity'
import {SANITY_API_VERSION} from '../sanity.constants'

type Label = {project?: string; client?: string}

// One lookup per Asset per session: the grids re-render often while dragging.
const labels = new Map<string, Promise<Label>>()

/** The Project title and client a gallery tile stands for. */
function useTileLabel(assetId: string | undefined): Label | undefined {
  const client = useClient({apiVersion: SANITY_API_VERSION})
  const [label, setLabel] = useState<Label>()
  useEffect(() => {
    if (!assetId) return undefined
    let current = true
    if (!labels.has(assetId)) {
      labels.set(assetId, client
        .fetch<Label | null>(`*[_id == $id][0]{"project": project->title, "client": coalesce(clientLabel, project->client)}`, {id: assetId})
        .then((result) => result ?? {})
        .catch(() => {
          labels.delete(assetId)
          return {}
        }))
    }
    labels.get(assetId)!.then((result) => { if (current) setLabel(result) })
    return () => { current = false }
  }, [assetId, client])
  return label
}

type Options = {
  /** The Work page field holding how many entries are shown, if limited. */
  countField?: string
  defaultCount?: number
}

/**
 * A tile in a Work page grid. Grid tiles show only the picture, so the
 * Project title and client go underneath. In a list that shows only its first
 * N entries, tiles past the limit are dimmed and labelled Not shown.
 */
export function galleryTile({countField, defaultCount = 0}: Options = {}): ComponentType<ObjectItemProps> {
  function GalleryTile(props: ObjectItemProps) {
    const stored = useFormValue(countField ? [countField] : ['__none'])
    const limit = typeof stored === 'number' && stored > 0 ? stored : defaultCount
    const hidden = Boolean(countField) && props.index >= limit
    const value = props.value as {asset?: {_ref?: string}; btsCaption?: string} | undefined
    const label = useTileLabel(value?.asset?._ref?.replace(/^drafts\./u, ''))
    const title = value?.btsCaption || label?.project
    return (
      <Box style={{position: 'relative'}}>
        <Box style={{opacity: hidden ? 0.45 : 1}}>
          {props.renderDefault(props)}
          <Stack gap={1} paddingX={1} paddingTop={2} paddingBottom={1}>
            <Text size={1} weight="medium" textOverflow="ellipsis">{title || ' '}</Text>
            <Text size={0} muted textOverflow="ellipsis">{label?.client || ' '}</Text>
          </Stack>
        </Box>
        {hidden ? (
          <Box style={{position: 'absolute', top: 6, left: 6, pointerEvents: 'none'}}>
            <Badge tone="caution" fontSize={0}>{`Not shown: past ${limit}`}</Badge>
          </Box>
        ) : null}
      </Box>
    )
  }
  GalleryTile.displayName = `GalleryTile(${countField ?? 'all'})`
  return GalleryTile
}
