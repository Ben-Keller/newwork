import {CheckmarkCircleIcon} from '@sanity/icons/CheckmarkCircle'
import {Box, Card, Flex, Heading, Stack, Text} from '@sanity/ui'
import {useEffect, useState} from 'react'
import {useClient} from 'sanity'
import {IntentLink} from 'sanity/router'
import styled from 'styled-components'
import {SANITY_API_VERSION} from '../sanity.constants'

type Row = {_id: string; _type: string; title?: string; thumb?: string; project?: string; projectId?: string; needsDescription?: boolean}
type Todo = {id: string; type: string; title: string; detail: string; thumb?: string}

const QUERY = `{
  "assets": *[_type == "mediaItem" && kind in ["image", "video"]]{
    _id, _type, title, "project": project->title, "projectId": project._ref,
    "thumb": select(kind == "video" => poster.asset->url, image.asset->url),
    "needsDescription": decorative != true && length(coalesce(alt, "")) == 0
  },
  "drafts": *[_id in path("drafts.**") && _type in ["work", "workPage", "contactPage", "footerSettings", "siteSettings"]]{
    _id, _type, title, "thumb": cover.poster.asset->url
  },
  "published": *[!(_id in path("drafts.**")) && _type in ["work", "mediaItem", "workPage", "contactPage", "footerSettings", "siteSettings"]]._id
}`

const PAGE_NAMES: Record<string, string> = {
  workPage: 'Work page', contactPage: 'Contact page', footerSettings: 'Footer', siteSettings: 'Brand & navigation',
}

const publishedId = (id: string) => id.replace(/^drafts\./u, '')

/** Assets, one per id with the draft winning, so a description typed in a draft counts. */
function latest(rows: Row[]): Row[] {
  const byId = new Map<string, Row>()
  for (const row of rows) {
    const id = publishedId(row._id)
    if (row._id !== id || !byId.has(id)) byId.set(id, row)
  }
  return [...byId.values()]
}

type Result = {assets: Row[]; drafts: Row[]; published: string[]}

function todos(result: Result): Todo[] {
  const assets = latest(result.assets)
  const live = new Set(result.published)
  const publishLabel = (id: string) => live.has(publishedId(id)) ? 'Publish changes' : 'Finish and publish'
  // A Project waiting to be published already covers its own photos and
  // films: publishing it publishes them, and its checklist lists what is missing.
  const draftProjects = new Set(result.drafts.filter((row) => row._type === 'work').map((row) => publishedId(row._id)))
  const ownTodo = (row: Row) => !row.projectId || !draftProjects.has(row.projectId)
  const describe = assets.filter((row) => row.needsDescription && ownTodo(row)).map((row) => ({
    id: publishedId(row._id), type: row._type, thumb: row.thumb,
    title: 'Add a description', detail: [row.title, row.project].filter(Boolean).join(' · '),
  }))
  const assetDrafts = result.assets.filter((row) => row._id.startsWith('drafts.') && !row.needsDescription && ownTodo(row)).map((row) => ({
    id: publishedId(row._id), type: row._type, thumb: row.thumb,
    title: publishLabel(row._id), detail: [row.title, row.project].filter(Boolean).join(' · '),
  }))
  const drafts = result.drafts.map((row) => ({
    id: publishedId(row._id), type: row._type, thumb: row.thumb,
    title: publishLabel(row._id), detail: row._type === 'work' ? `Project · ${row.title ?? 'Untitled'}` : PAGE_NAMES[row._type] ?? row._type,
  }))
  return [...drafts, ...describe, ...assetDrafts]
}

const List = styled.div`
  display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: .6rem;
  a { color: inherit; text-decoration: none; display: block; border-radius: 3px; }
  a:hover > * { background: color-mix(in srgb, currentColor 4%, transparent); }
  a:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
  img { width: 44px; height: 55px; object-fit: cover; display: block; border-radius: 2px; }
`

/** What is waiting: drafts to publish and pictures to describe, each a click from its document. */
export function OverviewTodo() {
  const client = useClient({apiVersion: SANITY_API_VERSION}).withConfig({perspective: 'raw'})
  const [items, setItems] = useState<Todo[] | null>(null)
  useEffect(() => {
    let active = true
    const load = () => client.fetch<Result>(QUERY).then((result) => { if (active) setItems(todos(result)) }).catch(() => undefined)
    void load()
    let timer: ReturnType<typeof setTimeout> | undefined
    const subscription = client.listen('*[_type in ["work", "mediaItem", "workPage", "contactPage", "footerSettings", "siteSettings"]]', {}, {includeResult: false, visibility: 'query'})
      .subscribe(() => {
        clearTimeout(timer)
        timer = setTimeout(load, 600)
      })
    return () => {
      active = false
      clearTimeout(timer)
      subscription.unsubscribe()
    }
  }, [client])

  if (!items) return null
  return (
    <Stack gap={3}>
      <Heading size={2}>{items.length ? `To do (${items.length})` : 'To do'}</Heading>
      {items.length === 0 ? (
        <Card padding={4} border radius={2} tone="positive">
          <Flex gap={3} align="center"><CheckmarkCircleIcon /><Text size={1}>Nothing waiting: everything is published and described.</Text></Flex>
        </Card>
      ) : (
        <List>
          {items.slice(0, 24).map((item) => (
            <IntentLink key={`${item.title}-${item.id}`} intent="edit" params={{id: item.id, type: item.type}}>
              <Card padding={2} border radius={2}>
                <Flex gap={3} align="center">
                  <Box style={{flex: 'none', width: 44, height: 55, background: 'color-mix(in srgb, currentColor 8%, transparent)', borderRadius: 2}}>
                    {item.thumb ? <img src={`${item.thumb}?w=88&h=110&fit=crop&auto=format`} alt="" /> : null}
                  </Box>
                  <Stack gap={2} style={{minWidth: 0}}>
                    <Text size={1} weight="semibold">{item.title}</Text>
                    <Text size={1} muted textOverflow="ellipsis">{item.detail}</Text>
                  </Stack>
                </Flex>
              </Card>
            </IntentLink>
          ))}
        </List>
      )}
      {items.length > 24 ? <Text size={1} muted>{`And ${items.length - 24} more.`}</Text> : null}
    </Stack>
  )
}
