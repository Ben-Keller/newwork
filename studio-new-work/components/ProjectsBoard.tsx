import {AddIcon} from '@sanity/icons/Add'
import {SearchIcon} from '@sanity/icons/Search'
import {Badge, Box, Button, Card, Flex, Spinner, Stack, Text, TextInput} from '@sanity/ui'
import {useCallback, useEffect, useMemo, useState, type ChangeEvent, type DragEvent} from 'react'
import {useClient} from 'sanity'
import styled from 'styled-components'
import {useRouter} from 'sanity/router'
import {usePaneRouter, type UserComponent} from 'sanity/structure'
import {SANITY_API_VERSION} from '../sanity.constants'
import {projectPage, type ProjectPage} from '../schemaTypes/projectPage'
import {setOnDrafts} from './draftPatch'

type Row = {
  _id: string
  title?: string
  client?: string
  pageStatus?: string
  template?: string
  unlisted?: boolean
  cover?: string
  owner?: string
}

type Project = Row & {id: string; page: ProjectPage; draft: boolean; published: boolean}

const QUERY = `*[_type == "work" && !(_id in path("versions.**"))]{
  _id, title, client, owner, pageStatus, template, unlisted, "cover": cover.poster.asset->url
}`

const COLUMNS: Array<{page: ProjectPage; title: string; note: string}> = [
  {page: 'notYet', title: 'Not launched yet', note: 'Gallery tiles open a pop-up'},
  {page: 'live', title: 'Live', note: 'Gallery tiles open the page'},
  {page: 'byLink', title: 'Hidden', note: 'Works by link; off the homepage and search'},
]

/** Who looks after a Project, shown on its card. */
const OWNERS: Record<string, string> = {oliver: 'Oliver', michael: 'Michael', collective: 'Collective'}

/** The three columns side by side when there is room, stacked when not. */
const Columns = styled.div`
  display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; align-items: start;
`

/** Card links read as cards, not underlined text. */
const Cards = styled.div`
  display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: .6rem;
  a { color: inherit; text-decoration: none; display: block; }
  a:focus-visible { outline: 2px solid var(--card-focus-ring-color); outline-offset: 2px; border-radius: 3px; }
`

function fold(rows: Row[]): Project[] {
  const byId = new Map<string, Project>()
  for (const row of rows) {
    const id = row._id.replace(/^drafts\./u, '')
    const isDraft = row._id !== id
    const existing = byId.get(id)
    if (existing && !isDraft) {
      existing.published = true
      continue
    }
    byId.set(id, {...row, id, page: projectPage(row), draft: isDraft || Boolean(existing?.draft), published: !isDraft || Boolean(existing?.published)})
  }
  return [...byId.values()].sort((a, b) => (a.title ?? '').localeCompare(b.title ?? ''))
}

function ProjectCard({project, selected, onDragStart}: {project: Project; selected: boolean; onDragStart: () => void}) {
  const {ChildLink} = usePaneRouter()
  return (
    <ChildLink childId={project.id}>
      <Card
        radius={2}
        border
        overflow="hidden"
        tone={selected ? 'primary' : 'default'}
        draggable
        onDragStart={(event: DragEvent) => {
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData('text/plain', project.id)
          onDragStart()
        }}
        style={{cursor: 'grab'}}
      >
        <Card tone="transparent" style={{aspectRatio: '4 / 3'}}>
          {project.cover ? (
            <img
              src={`${project.cover}?w=360&h=270&fit=crop&auto=format`}
              alt=""
              draggable={false}
              style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}}
            />
          ) : (
            <Flex align="center" justify="center" style={{height: '100%'}}><Text size={1} muted>No cover yet</Text></Flex>
          )}
        </Card>
        <Stack gap={2} padding={3}>
          <Text size={1} weight="semibold" textOverflow="ellipsis">{project.title || 'Untitled Project'}</Text>
          <Text size={0} muted textOverflow="ellipsis">{[project.client, OWNERS[project.owner ?? '']].filter(Boolean).join(' · ') || ' '}</Text>
          {!project.published ? <Box><Badge tone="caution" fontSize={0}>Not published yet</Badge></Box>
            : project.draft ? <Box><Badge tone="caution" fontSize={0}>Unpublished changes</Badge></Box> : null}
        </Stack>
      </Card>
    </ChildLink>
  )
}

/**
 * Every Project as a picture board, in columns by where its page stands.
 * Click a card to open the Project beside the board; drag a card to another
 * column to change its Project page setting (it waits for Publish).
 */
export const ProjectsBoard: UserComponent = function ProjectsBoard(props) {
  const client = useClient({apiVersion: SANITY_API_VERSION}).withConfig({perspective: 'raw'})
  const router = useRouter()
  const [projects, setProjects] = useState<Project[] | undefined>()
  const [search, setSearch] = useState('')
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<ProjectPage | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    client.fetch<Row[]>(QUERY).then((rows) => setProjects(fold(rows))).catch(() => setProjects([]))
  }, [client])

  useEffect(() => {
    load()
    let timer: ReturnType<typeof setTimeout> | undefined
    const subscription = client.listen('*[_type == "work"]', {}, {includeResult: false, visibility: 'query'}).subscribe(() => {
      clearTimeout(timer)
      timer = setTimeout(load, 400)
    })
    return () => {
      clearTimeout(timer)
      subscription.unsubscribe()
    }
  }, [client, load])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (projects ?? []).filter((project) => !term || `${project.title ?? ''} ${project.client ?? ''}`.toLowerCase().includes(term))
  }, [projects, search])

  const move = async (id: string, page: ProjectPage) => {
    const project = projects?.find((item) => item.id === id)
    if (!project || project.page === page) return
    setError(null)
    setProjects((current) => current?.map((item) => item.id === id ? {...item, page, draft: true} : item))
    try {
      await setOnDrafts(client, [{id, set: {pageStatus: page}}])
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'That move was not saved.')
      load()
    }
  }

  if (!projects) return <Flex padding={5} justify="center"><Spinner muted /></Flex>

  return (
    <Box padding={4} style={{minHeight: '100%'}}>
      <Stack gap={4}>
        <Flex gap={3} align="center" wrap="wrap">
          <Box flex={1} style={{minWidth: 180}}>
            <TextInput
              icon={SearchIcon}
              fontSize={1}
              placeholder="Find a Project"
              value={search}
              onChange={(event: ChangeEvent<HTMLInputElement>) => setSearch(event.currentTarget.value)}
            />
          </Box>
          <Button
            icon={AddIcon}
            text="New project"
            tone="primary"
            fontSize={1}
            onClick={() => router.navigateIntent('create', {type: 'work', template: 'work-project'})}
          />
        </Flex>
        <Text size={1} muted>
          Click a Project to open it. Drag it to another column to change its Project page, then Publish the Project.
        </Text>
        {error ? <Card padding={3} radius={2} tone="critical" border><Text size={1}>{error}</Text></Card> : null}
        <Columns>
          {COLUMNS.map((column) => {
            const items = visible.filter((project) => project.page === column.page)
            return (
              <Card
                key={column.page}
                padding={3}
                radius={2}
                tone={over === column.page ? 'primary' : 'transparent'}
                style={{minHeight: 160}}
                onDragOver={(event: DragEvent) => {
                  if (!dragging) return
                  event.preventDefault()
                  setOver(column.page)
                }}
                onDragLeave={() => setOver(null)}
                onDrop={(event: DragEvent) => {
                  event.preventDefault()
                  setOver(null)
                  const id = event.dataTransfer.getData('text/plain') || dragging
                  setDragging(null)
                  if (id) void move(id, column.page)
                }}
              >
                <Stack gap={3}>
                  <Stack gap={2}>
                    <Flex align="center" gap={2}>
                      <Text size={1} weight="semibold">{column.title}</Text>
                      <Text size={1} muted>{items.length}</Text>
                    </Flex>
                    <Text size={0} muted>{column.note}</Text>
                  </Stack>
                  <Cards>
                    {items.map((project) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        selected={props.childItemId === project.id}
                        onDragStart={() => setDragging(project.id)}
                      />
                    ))}
                  </Cards>
                </Stack>
              </Card>
            )
          })}
        </Columns>
      </Stack>
    </Box>
  )
}

