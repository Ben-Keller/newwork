import {useEffect, useRef} from 'react'
import {set, unset, useClient, type ObjectInputProps} from 'sanity'
import {SANITY_API_VERSION} from '../sanity.constants'

type BrandValue = {format?: string; file?: {asset?: {_ref?: string}}; image?: {asset?: {_ref?: string}}}

/** The width and height in an SVG's viewBox, which the website uses for its proportions. */
async function svgSize(url: string): Promise<{width: number; height: number} | undefined> {
  const text = await fetch(url).then((response) => (response.ok ? response.text() : ''))
  const viewBox = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/iu.exec(text)
  const width = Number(viewBox?.[1])
  const height = Number(viewBox?.[2])
  return width > 0 && height > 0 ? {width, height} : undefined
}

/**
 * A logo upload with nothing technical to fill in. When a new SVG is chosen
 * its proportions are read from the file; a new PNG uses its own size.
 */
export function BrandAssetInput(props: ObjectInputProps) {
  const value = props.value as BrandValue | undefined
  const client = useClient({apiVersion: SANITY_API_VERSION})
  const ref = value?.format === 'file' ? value.file?.asset?._ref : value?.image?.asset?._ref
  const first = useRef(ref)
  const {onChange} = props

  useEffect(() => {
    // Only a newly chosen file changes anything; opening the form never does.
    if (!ref || ref === first.current) return undefined
    first.current = ref
    let current = true
    if (value?.format !== 'file') {
      onChange([unset(['width']), unset(['height'])])
      return undefined
    }
    client.fetch<string | null>('*[_id == $ref][0].url', {ref})
      .then((url) => (url && /\.svg(?:\?|$)/iu.test(url) ? svgSize(url) : undefined))
      .then((size) => {
        if (!current) return
        onChange(size ? [set(size.width, ['width']), set(size.height, ['height'])] : [unset(['width']), unset(['height'])])
      })
      .catch(() => undefined)
    return () => { current = false }
  }, [client, onChange, ref, value?.format])

  return props.renderDefault(props)
}
