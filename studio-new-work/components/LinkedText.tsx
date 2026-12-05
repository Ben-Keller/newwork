import {Stack, Text, TextInput} from '@sanity/ui'
import {useEffect, useState, type ChangeEvent} from 'react'

/**
 * A text field for another document's value: it writes as you type and
 * follows edits made elsewhere while it is not being typed in.
 */
export function LinkedText({label, value, placeholder, onCommit}: {
  label?: string
  value: string
  placeholder?: string
  onCommit: (next: string) => void
}) {
  const [text, setText] = useState(value)
  const [focused, setFocused] = useState(false)
  useEffect(() => { if (!focused) setText(value) }, [focused, value])
  const input = (
    <TextInput
      fontSize={1}
      value={text}
      placeholder={placeholder}
      aria-label={label ?? placeholder}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onChange={(event: ChangeEvent<HTMLInputElement>) => {
        setText(event.currentTarget.value)
        onCommit(event.currentTarget.value)
      }}
    />
  )
  if (!label) return input
  return (
    <Stack gap={2}>
      <Text size={1} weight="medium">{label}</Text>
      {input}
    </Stack>
  )
}
