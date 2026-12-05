import {Badge, Box, Stack, Text} from '@sanity/ui'
import {createContext, useContext, useMemo, type ComponentType} from 'react'
import {useFormValue, type ArrayOfObjectsInputProps, type PreviewProps} from 'sanity'

type Options = {
  /** The Work page field holding how many entries are shown, if limited. */
  countField?: string
  defaultCount?: number
}

type Limit = {limit: number; order: string[]}

/** The show-limit of the grid a tile is in, if that grid has one. */
const GridLimit = createContext<Limit | null>(null)

/**
 * A Work page grid that shows only its first N entries. Tiles read the limit
 * from here to mark the ones past it.
 */
export function galleryGrid({countField, defaultCount = 0}: Options = {}): ComponentType<ArrayOfObjectsInputProps> {
  function GalleryGrid(props: ArrayOfObjectsInputProps) {
    const stored = useFormValue(countField ? [countField] : ['__none'])
    const limit = typeof stored === 'number' && stored > 0 ? stored : defaultCount
    const keys = (props.value ?? []).map((item) => item._key).join(' ')
    const context = useMemo(() => (countField ? {limit, order: keys ? keys.split(' ') : []} : null), [limit, keys])
    return <GridLimit.Provider value={context}>{props.renderDefault(props)}</GridLimit.Provider>
  }
  GalleryGrid.displayName = `GalleryGrid(${countField ?? 'all'})`
  return GalleryGrid
}

type PlacementPreviewProps = PreviewProps & {placementKey?: string; client?: string}

/**
 * A gallery placement. Grid tiles show only the picture, so the Project title
 * and client go underneath, and tiles past the grid's limit are dimmed and
 * labelled Not shown. Other layouts are left as they are.
 */
export function PlacementPreview(props: PlacementPreviewProps) {
  const grid = useContext(GridLimit)
  if (props.layout !== 'media') return props.renderDefault(props)
  const index = grid && props.placementKey ? grid.order.indexOf(props.placementKey) : -1
  const hiddenPast = grid && index >= grid.limit ? grid.limit : undefined
  const title = typeof props.title === 'string' ? props.title : ''
  return (
    <Box style={{position: 'relative'}}>
      <Box style={{opacity: hiddenPast ? 0.45 : 1}}>
        {props.renderDefault(props)}
        <Stack gap={1} paddingX={2} paddingBottom={2}>
          <Text size={1} weight="medium" textOverflow="ellipsis">{title || '\u00a0'}</Text>
          <Text size={0} muted textOverflow="ellipsis">{props.client || '\u00a0'}</Text>
        </Stack>
      </Box>
      {hiddenPast ? (
        <Box style={{position: 'absolute', top: 10, left: 10, pointerEvents: 'none'}}>
          <Badge tone="caution" fontSize={0}>{`Not shown: past ${hiddenPast}`}</Badge>
        </Box>
      ) : null}
    </Box>
  )
}
