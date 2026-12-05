import {Badge, Box} from '@sanity/ui'
import type {ComponentType} from 'react'
import {useFormValue, type ObjectItemProps} from 'sanity'

/**
 * An entry in a Work page list that shows only its first N entries. Entries
 * past the limit are dimmed and labelled, so it is clear which cards the
 * website leaves out.
 */
export function limitedItem(countField: string, defaultCount: number): ComponentType<ObjectItemProps> {
  function LimitedItem(props: ObjectItemProps) {
    const stored = useFormValue([countField])
    const limit = typeof stored === 'number' && stored > 0 ? stored : defaultCount
    const hidden = props.index >= limit
    if (!hidden) return props.renderDefault(props)
    return (
      <Box style={{position: 'relative'}}>
        <Box style={{opacity: 0.45}}>{props.renderDefault(props)}</Box>
        <Box style={{position: 'absolute', top: 6, left: 6, pointerEvents: 'none'}}>
          <Badge tone="caution" fontSize={0}>{`Not shown: past ${limit}`}</Badge>
        </Box>
      </Box>
    )
  }
  LimitedItem.displayName = `LimitedItem(${countField})`
  return LimitedItem
}
