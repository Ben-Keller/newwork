import {Card, Flex, Text} from '@sanity/ui'
import {useCallback} from 'react'
import {set, type StringInputProps} from 'sanity'
import styled from 'styled-components'

/** Shown in the field, the editing guide and the docs. Keep them in step. */
export const PROJECT_TEMPLATES = [
  {
    value: 'feature',
    title: 'Feature',
    description: 'The default. No page: clicking a gallery card brings that photo or film forward over the darkened gallery. Click outside to close.',
  },
  {
    value: 'video',
    title: 'Video',
    description: 'Opens on the film, then a few stills, the description and credits.',
  },
  {
    value: 'photo',
    title: 'Photo',
    description: 'Opens on a lead photograph; the photographs then form the page.',
  },
] as const

type TemplateValue = (typeof PROJECT_TEMPLATES)[number]['value']

const Choice = styled.button`
  all: unset; box-sizing: border-box; display: block; width: 100%; cursor: pointer; border-radius: 3px;
  &:focus-visible { outline: 2px solid var(--card-focus-ring-color); outline-offset: 2px; }
`
const Column = styled.div`display: grid; gap: .75rem;`
const Choices = styled.div`display: grid; gap: .75rem; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));`
const Pad = styled.div`display: grid; gap: .75rem; padding: .75rem;`
const Sketch = styled.svg`display: block; width: 100%; height: auto; border-radius: 2px; background: #efede6;`

/** Wireframe of each page: hero, body media, then credits and next project. */
function TemplateSketch({value}: {value: TemplateValue}) {
  const ink = '#2b2c28'; const soft = '#c9c6bb'; const line = '#8f8c82'
  if (value === 'feature') {
    // The gallery dimmed behind one card brought forward.
    return (
      <Sketch viewBox="0 0 160 116" aria-hidden="true">
        {[0, 1, 2, 3].flatMap((col) => [0, 1].map((row) => (
          <rect key={`${col}-${row}`} x={10 + col * 36} y={8 + row * 52} width="32" height="48" rx="1" fill={soft} />
        )))}
        <rect x="0" y="0" width="160" height="116" fill={ink} opacity=".55" />
        <rect x="52" y="14" width="56" height="78" rx="1.5" fill="#efede6" />
        <rect x="56" y="18" width="48" height="64" rx="1" fill={ink} opacity=".82" />
        <rect x="62" y="98" width="36" height="2.5" rx="1" fill="#efede6" />
      </Sketch>
    )
  }
  return (
    <Sketch viewBox="0 0 160 116" aria-hidden="true">
      <rect x="10" y="8" width="60" height="5" rx="1" fill={ink} />
      <rect x="10" y="16" width="40" height="2.5" rx="1" fill={line} />
      {value === 'video' ? (
        <>
          <rect x="10" y="24" width="140" height="46" rx="1.5" fill={ink} />
          <path d="M75 40 l12 7 l-12 7 z" fill="#efede6" />
          <rect x="10" y="76" width="44" height="22" rx="1" fill={soft} />
          <rect x="58" y="76" width="44" height="22" rx="1" fill={soft} />
          <rect x="106" y="76" width="44" height="22" rx="1" fill={soft} />
        </>
      ) : (
        <>
          <rect x="35" y="24" width="90" height="52" rx="1.5" fill={ink} opacity=".82" />
          <rect x="10" y="80" width="64" height="18" rx="1" fill={soft} />
          <rect x="78" y="80" width="34" height="18" rx="1" fill={soft} />
          <rect x="116" y="80" width="34" height="18" rx="1" fill={soft} />
        </>
      )}
      <rect x="10" y="104" width="70" height="2.5" rx="1" fill={line} />
      <rect x="10" y="109" width="50" height="2.5" rx="1" fill={line} />
    </Sketch>
  )
}

export function ProjectTemplateInput(props: StringInputProps) {
  const {value, onChange, readOnly, elementProps} = props
  const choose = useCallback((next: string) => { if (!readOnly && next !== value) onChange(set(next)) }, [onChange, readOnly, value])
  return (
    <Column>
      {value === 'featured' && (
        <Card radius={2} tone="caution" border>
          <Pad><Text size={1}>This project used the retired Featured template. Until you choose, the website shows it as Video when the project has a film, and as Photo when it does not.</Text></Pad>
        </Card>
      )}
      <Choices role="radiogroup" aria-label="Page template" id={elementProps.id}>
        {PROJECT_TEMPLATES.map((template) => {
          const selected = value === template.value
          return (
            <Choice key={template.value} type="button" role="radio" aria-checked={selected} disabled={readOnly}
              onClick={() => choose(template.value)} data-template={template.value}>
              <Card radius={2} border tone={selected ? 'primary' : 'default'} style={selected ? {boxShadow: 'inset 0 0 0 1px var(--card-focus-ring-color)'} : undefined}>
                <Pad>
                  <TemplateSketch value={template.value} />
                  <Flex align="center" gap={2}>
                    <Text size={2} weight="semibold">{template.title}</Text>
                    {selected && <Text size={1} muted>Selected</Text>}
                  </Flex>
                  <Text size={1} muted>{template.description}</Text>
                </Pad>
              </Card>
            </Choice>
          )
        })}
      </Choices>
      <Text size={1} muted>{value === 'feature'
        ? 'Feature needs only a cover and linked Assets. Each Asset can carry its own Client label for the gallery board and the pop-up. Project page sections are kept for later but not shown.'
        : 'Pages show the opening image or film plus up to six more, then the credits and the next project.'}</Text>
    </Column>
  )
}
