import {Badge, Box, Stack, Text} from '@sanity/ui'
import {useCallback, useEffect, useState, type ComponentType, type ReactNode} from 'react'
import {useClient, useFormValue, type ArrayOfObjectsInputProps, type RenderPreviewCallbackProps} from 'sanity'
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

type Placement = {_key?: string; asset?: {_ref?: string}; btsCaption?: string}

function TileCaption({value, hiddenPast, children}: {value: Placement; hiddenPast?: number; children: ReactNode}) {
  const label = useTileLabel(value.asset?._ref?.replace(/^drafts\./u, ''))
  const title = value.btsCaption || label?.project
  return (
    <Box style={{position: 'relative'}}>
      <Box style={{opacity: hiddenPast ? 0.45 : 1}}>
        {children}
        <Stack gap={1} paddingX={2} paddingTop={2} paddingBottom={2}>
          <Text size={1} weight="medium" textOverflow="ellipsis">{title || '\u00a0'}</Text>
          <Text size={0} muted textOverflow="ellipsis">{label?.client || '\u00a0'}</Text>
        </Stack>
      </Box>
      {hiddenPast ? (
        <Box style={{position: 'absolute', top: 6, left: 6, pointerEvents: 'none'}}>
          <Badge tone="caution" fontSize={0}>{`Not shown: past ${hiddenPast}`}</Badge>
        </Box>
      ) : null}
    </Box>
  )
}

/**
 * A Work page grid. Grid tiles show only the picture, so the Project title
 * and client go underneath each one. In a list that shows only its first N
 * entries, tiles past the limit are dimmed and labelled Not shown.
 *
 * Grid layout renders its own tiles and ignores a member's components.item,
 * but it draws each picture through the array's renderPreview, so the caption
 * is added there.
 */
export function galleryGrid({countField, defaultCount = 0}: Options = {}): ComponentType<ArrayOfObjectsInputProps> {
  function GalleryGrid(props: ArrayOfObjectsInputProps) {
    const stored = useFormValue(countField ? [countField] : ['__none'])
    const limit = typeof stored === 'number' && stored > 0 ? stored : defaultCount
    const {renderPreview, value: items} = props
    const wrapped = useCallback((previewProps: RenderPreviewCallbackProps) => {
      const value = previewProps.value as Placement | undefined
      if (previewProps.layout !== 'media' || !value?._key) return renderPreview(previewProps)
      const index = (items ?? []).findIndex((item) => item._key === value._key)
      const hiddenPast = countField && index >= limit ? limit : undefined
      return <TileCaption value={value} hiddenPast={hiddenPast}>{renderPreview(previewProps)}</TileCaption>
    }, [renderPreview, items, limit])
    return props.renderDefault({...props, renderPreview: wrapped})
  }
  GalleryGrid.displayName = `GalleryGrid(${countField ?? 'all'})`
  return GalleryGrid
}
