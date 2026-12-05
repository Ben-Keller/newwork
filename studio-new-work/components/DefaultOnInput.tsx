import type {BooleanInputProps} from 'sanity'

/**
 * A switch whose unset value means on, as the website reads it, so an
 * untouched switch shows on instead of off.
 */
export function DefaultOnInput(props: BooleanInputProps) {
  return props.renderDefault({...props, value: props.value ?? true})
}
