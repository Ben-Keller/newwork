import {LaunchIcon} from '@sanity/icons/Launch'
import {PublishIcon} from '@sanity/icons/Publish'
import {Badge, Box, Button, Card, Flex, Radio, Stack, Text} from '@sanity/ui'
import {useEffect, useState} from 'react'
import {
  useClient,
  useDocumentOperation,
  useEditState,
  useValidationStatus,
  type ObjectInputProps,
} from 'sanity'
import {useRouter} from 'sanity/router'
import {usePaneRouter} from 'sanity/structure'
import {SANITY_API_VERSION} from '../sanity.constants'
import {LinkedText} from './LinkedText'
import {publishProjectAssets} from './publishWithAssets'
import {PROJECT_PAGE_OPTIONS, pageIsOn, projectPage, type ProjectPage} from '../schemaTypes/projectPage'

const PROJECT_QUERY = `*[_id == $assetId][0].project._ref`

/** The id of the Project an Asset belongs to. */
function useProjectId(assetId: string | undefined): string | null | undefined {
  const client = useClient({apiVersion: SANITY_API_VERSION})
  const [projectId, setProjectId] = useState<string | null>()
  useEffect(() => {
    if (!assetId) {
      setProjectId(null)
      return undefined
    }
    let current = true
    client.fetch<string | null>(PROJECT_QUERY, {assetId})
      .then((result) => { if (current) setProjectId(result ? result.replace(/^drafts\./u, '') : null) })
      .catch(() => { if (current) setProjectId(null) })
    return () => { current = false }
  }, [assetId, client])
  return projectId
}

const LAYOUTS = [{value: 'video', title: 'Video'}, {value: 'photo', title: 'Photo'}]

/**
 * The Project's core settings, edited in place. They are the Project's own
 * fields, not copies: a change here is the same change as in the Project, and
 * the Project is published with its own button.
 */
function ProjectSettings({projectId, onOpen}: {projectId: string; onOpen: () => void}) {
  const editState = useEditState(projectId, 'work')
  const {patch, publish} = useDocumentOperation(projectId, 'work')
  const doc = (editState.draft ?? editState.published) as Record<string, unknown> | null
  const validation = useValidationStatus(editState.draft?._id ?? projectId, 'work', true)
  const client = useClient({apiVersion: SANITY_API_VERSION})

  if (!editState.ready) return <Card padding={3} radius={2} border><Text size={1} muted>Loading Project…</Text></Card>
  if (!doc) return null

  const set = (field: string, value: unknown) => {
    const empty = value === '' || value === undefined
    patch.execute([empty ? {unset: [field]} : {set: {[field]: value}}])
  }
  const page = projectPage(doc)
  const errors = validation.validation.filter((marker) => marker.level === 'error')
  const changed = Boolean(editState.draft)
  const status = !editState.published
    ? {tone: 'caution' as const, text: 'Not published yet'}
    : changed
      ? {tone: 'caution' as const, text: 'Unpublished changes'}
      : {tone: 'positive' as const, text: 'Published'}
  const canPublish = changed && errors.length === 0 && !validation.isValidating && !publish.disabled

  return (
    <Card padding={4} radius={2} border tone="transparent">
      <Stack gap={4}>
        <Flex align="center" gap={2}>
          <Box flex={1}><Text size={1} weight="semibold">Project</Text></Box>
          <Badge tone={status.tone} fontSize={0}>{status.text}</Badge>
          <Button mode="ghost" fontSize={1} padding={2} icon={LaunchIcon} text="Open full project" onClick={onOpen} />
        </Flex>

        <LinkedText label="Title" value={typeof doc.title === 'string' ? doc.title : ''} onCommit={(next) => set('title', next)} />
        <LinkedText label="Client" value={typeof doc.client === 'string' ? doc.client : ''} onCommit={(next) => set('client', next)} />

        <Stack gap={3}>
          <Text size={1} weight="medium">Project page</Text>
          {PROJECT_PAGE_OPTIONS.map((option) => (
            <Flex key={option.value} as="label" align="center" gap={2} style={{cursor: 'pointer'}}>
              <Radio
                name={`page-${projectId}`}
                checked={page === option.value}
                onChange={() => set('pageStatus', option.value satisfies ProjectPage)}
              />
              <Text size={1}>{option.title}</Text>
            </Flex>
          ))}
        </Stack>

        {pageIsOn(doc) ? (
          <Stack gap={2}>
            <Text size={1} weight="medium">Page layout</Text>
            <Flex gap={2}>
              {LAYOUTS.map((layout) => (
                <Button
                  key={layout.value}
                  fontSize={1}
                  padding={2}
                  mode={doc.template === layout.value ? 'default' : 'ghost'}
                  tone={doc.template === layout.value ? 'primary' : 'default'}
                  text={layout.title}
                  onClick={() => set('template', layout.value)}
                />
              ))}
            </Flex>
          </Stack>
        ) : null}

        {changed && errors.length > 0 ? (
          <Card padding={3} radius={2} tone="critical" border>
            <Stack gap={2}>
              <Text size={1} weight="medium">Before this Project can be published:</Text>
              {[...new Set(errors.map((marker) => marker.message))].slice(0, 3).map((message) => <Text key={message} size={1}>{message}</Text>)}
              <Text size={1} muted>Open the full project to fix these.</Text>
            </Stack>
          </Card>
        ) : null}

        {changed ? (
          <Flex justify="flex-end">
            <Button
              tone="positive"
              fontSize={1}
              icon={PublishIcon}
              text="Publish project"
              disabled={!canPublish}
              onClick={() => void publishProjectAssets(client, projectId).then(() => publish.execute())}
            />
          </Flex>
        ) : null}
      </Stack>
    </Card>
  )
}

/**
 * A photo or film in no Project yet. Its tile opens a pop-up showing its
 * client label, which is edited here on the Asset itself.
 */
function LooseAssetSettings({assetId, onOpen}: {assetId: string; onOpen: () => void}) {
  const editState = useEditState(assetId, 'mediaItem')
  const {patch, publish} = useDocumentOperation(assetId, 'mediaItem')
  const doc = (editState.draft ?? editState.published) as Record<string, unknown> | null
  const validation = useValidationStatus(editState.draft?._id ?? assetId, 'mediaItem', true)

  if (!editState.ready) return <Card padding={3} radius={2} border><Text size={1} muted>Loading…</Text></Card>
  if (!doc) return null

  const label = typeof doc.clientLabel === 'string' ? doc.clientLabel : ''
  const changed = Boolean(editState.draft)
  const errors = validation.validation.filter((marker) => marker.level === 'error')
  const status = !editState.published
    ? {tone: 'caution' as const, text: 'Not published yet'}
    : changed
      ? {tone: 'caution' as const, text: 'Unpublished changes'}
      : {tone: 'positive' as const, text: 'Published'}
  const canPublish = changed && errors.length === 0 && !validation.isValidating && !publish.disabled

  return (
    <Card padding={4} radius={2} border tone="transparent">
      <Stack gap={4}>
        <Flex align="center" gap={2}>
          <Box flex={1}><Text size={1} weight="semibold">Not in a Project yet</Text></Box>
          <Badge tone={status.tone} fontSize={0}>{status.text}</Badge>
          <Button mode="ghost" fontSize={1} padding={2} icon={LaunchIcon} text="Open to assign" onClick={onOpen} />
        </Flex>
        <Text size={1} muted>Its tile opens a pop-up. Open it and choose a Project when you know which one it belongs to.</Text>
        <LinkedText
          label="Client"
          value={label}
          placeholder="Shown on the homepage, e.g. ESTEE LAUDER"
          onCommit={(next) => patch.execute([next ? {set: {clientLabel: next}} : {unset: ['clientLabel']}])}
        />
        {changed && errors.length > 0 ? (
          <Card padding={3} radius={2} tone="critical" border>
            <Stack gap={2}>
              {[...new Set(errors.map((marker) => marker.message))].slice(0, 3).map((message) => <Text key={message} size={1}>{message}</Text>)}
            </Stack>
          </Card>
        ) : null}
        {changed ? (
          <Flex justify="flex-end">
            <Button tone="positive" fontSize={1} icon={PublishIcon} text="Publish" disabled={!canPublish} onClick={() => publish.execute()} />
          </Flex>
        ) : null}
      </Stack>
    </Card>
  )
}

/**
 * A gallery entry. In the Front gallery its Project's core settings are
 * edited right here; on the pinboard it just names the Project.
 */
export function PlacementInput(props: ObjectInputProps) {
  const value = props.value as {asset?: {_ref?: string}} | undefined
  const assetId = value?.asset?._ref?.replace(/^drafts\./u, '')
  const projectId = useProjectId(assetId)
  const pane = usePaneRouter()
  const router = useRouter()
  const pinboard = props.path.some((segment) => segment === 'behindTheScenes')

  // Opens a document in a pane beside the gallery.
  const open = (id: string, type: string) => router.navigate({
    panes: [...pane.routerPanesState.slice(0, pane.groupIndex + 1), [{id, params: {type}}]],
  })

  if (!projectId) {
    // Still loading, or no Asset chosen yet.
    if (projectId === undefined || !assetId) return props.renderDefault(props)
    return (
      <Stack gap={5}>
        {pinboard ? null : <LooseAssetSettings assetId={assetId} onOpen={() => open(assetId, 'mediaItem')} />}
        {props.renderDefault(props)}
      </Stack>
    )
  }
  const openProject = () => open(projectId, 'work')

  return (
    <Stack gap={5}>
      {pinboard ? (
        <Flex justify="flex-end">
          <Button mode="ghost" fontSize={1} padding={2} icon={LaunchIcon} text="Open project" onClick={openProject} />
        </Flex>
      ) : (
        <ProjectSettings projectId={projectId} onOpen={openProject} />
      )}
      {props.renderDefault(props)}
    </Stack>
  )
}
