import {CopyIcon} from '@sanity/icons/Copy'
import {LaunchIcon} from '@sanity/icons/Launch'
import {Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {useFormValue, type BooleanInputProps} from 'sanity'
import {WEBSITE_URL} from '../website'

/** The address of a photo or film's hidden page. */
export function hiddenPageUrl(kind: unknown, slug: unknown): string | undefined {
  if (typeof slug !== 'string' || !slug) return undefined
  return `${WEBSITE_URL}${kind === 'video' ? 'film' : 'photo'}/${encodeURIComponent(slug)}`
}

/** The Hidden page switch, and once it is on, the link to share. */
export function HiddenPageInput(props: BooleanInputProps) {
  const kind = useFormValue(['kind'])
  const slug = (useFormValue(['slug']) as {current?: string} | undefined)?.current
  const url = props.value ? hiddenPageUrl(kind, slug) : undefined
  return (
    <Stack gap={3}>
      {props.renderDefault(props)}
      {url ? (
        <Card padding={3} radius={2} border tone="transparent">
          <Flex align="center" gap={2}>
            <Text size={1} textOverflow="ellipsis" style={{flex: 1, minWidth: 0}}>{url}</Text>
            <Button mode="ghost" fontSize={1} padding={2} icon={CopyIcon} text="Copy" onClick={() => void navigator.clipboard.writeText(url)} />
            <Button as="a" href={url} target="_blank" rel="noopener noreferrer" mode="ghost" fontSize={1} padding={2} icon={LaunchIcon} text="Open" />
          </Flex>
          <Text size={0} muted style={{marginTop: 8}}>Works once published and the website has updated.</Text>
        </Card>
      ) : null}
    </Stack>
  )
}
