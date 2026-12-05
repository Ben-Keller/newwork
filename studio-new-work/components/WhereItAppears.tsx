import {Box, Flex, Stack, Text} from '@sanity/ui'
import type {FunctionComponent, ReactNode} from 'react'
import type {FieldProps} from 'sanity'

const INK = '#191a17'
const PAPER = '#f3f0e8'
const MARK = '#e3b341'

/** The homepage train board, where a Project's client shows on hover. */
const Board = (
  <svg viewBox="0 0 72 44" width="72" height="44" aria-hidden="true">
    <rect width="72" height="44" rx="3" fill={PAPER} />
    <rect x="6" y="6" width="60" height="14" rx="1.5" fill={INK} />
    {[0, 1, 2, 3, 4, 5].map((cell) => <rect key={cell} x={9 + cell * 9.5} y="8.5" width="7.5" height="9" rx="1" fill={cell < 4 ? MARK : '#3a3b34'} />)}
    {[0, 1, 2, 3].map((tile) => <rect key={tile} x={6 + tile * 15.5} y="25" width="13" height="14" rx="1" fill="#cfcabd" />)}
  </svg>
)

/** The top of a Project page: the opening picture, then title and description. */
const PageIntro = (
  <svg viewBox="0 0 72 44" width="72" height="44" aria-hidden="true">
    <rect width="72" height="44" rx="3" fill={PAPER} />
    <rect x="6" y="5" width="60" height="18" rx="1" fill="#cfcabd" />
    <rect x="6" y="27" width="26" height="3.5" rx="1" fill={INK} />
    <rect x="6" y="33" width="44" height="2.5" rx="1" fill={MARK} />
    <rect x="6" y="38" width="36" height="2.5" rx="1" fill={MARK} />
  </svg>
)

/** The foot of another Project page, with the next Project's card. */
const NextLink = (
  <svg viewBox="0 0 72 44" width="72" height="44" aria-hidden="true">
    <rect width="72" height="44" rx="3" fill={PAPER} />
    <rect x="6" y="6" width="34" height="3" rx="1" fill="#b9b5aa" />
    <rect x="6" y="12" width="26" height="3" rx="1" fill="#b9b5aa" />
    <rect x="44" y="6" width="22" height="32" rx="1.5" fill={MARK} />
    <rect x="47" y="31" width="14" height="2.5" rx="1" fill={INK} />
  </svg>
)

const SKETCHES = {board: Board, pageIntro: PageIntro, nextLink: NextLink} satisfies Record<string, ReactNode>

/**
 * A field with a small sketch of where its content appears on the website,
 * so the client can see what they are writing for.
 */
export function appearsOn(sketch: keyof typeof SKETCHES, caption: string): FunctionComponent<FieldProps> {
  function WhereItAppears(props: FieldProps) {
    return (
      <Stack gap={3}>
        {props.renderDefault(props)}
        <Flex gap={3} align="center">
          <Box style={{flex: 'none', lineHeight: 0}}>{SKETCHES[sketch]}</Box>
          <Text size={1} muted>{caption}</Text>
        </Flex>
      </Stack>
    )
  }
  WhereItAppears.displayName = `WhereItAppears(${sketch})`
  return WhereItAppears
}
