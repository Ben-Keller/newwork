import {CheckmarkCircleIcon} from '@sanity/icons/CheckmarkCircle'
import {CircleIcon} from '@sanity/icons/Circle'
import {InfoOutlineIcon} from '@sanity/icons/InfoOutline'
import {Box, Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {useEffect, useMemo, useState} from 'react'
import {useClient, type ObjectInputProps} from 'sanity'
import {useRouter} from 'sanity/router'
import {projectPage} from '../schemaTypes/projectPage'
import {SANITY_API_VERSION} from '../sanity.constants'
import {
  READINESS_ASSETS_QUERY,
  latestAssets,
  READINESS_TAB_NAMES,
  projectReadinessItems,
  type ReadinessAsset,
} from '../schemaTypes/projectReadiness'

type ChecklistData = {assets: ReadinessAsset[]; galleryCards: number}

const CHECKLIST_QUERY = `{
  "assets": ${READINESS_ASSETS_QUERY},
  "galleryCards": count(*[_id == "workPage"][0].gallery[asset._ref in *[_type == "mediaItem" && project._ref == $workId]._id])
}`

/** Linked Assets and gallery picks, refreshed whenever one of them changes. */
function useChecklistData(workId: string): ChecklistData | undefined {
  const base = useClient({apiVersion: SANITY_API_VERSION})
  const client = useMemo(() => base.withConfig({perspective: 'raw'}), [base])
  const [data, setData] = useState<ChecklistData>()
  useEffect(() => {
    if (!workId) return undefined
    let current = true
    const load = () => client.fetch<ChecklistData>(CHECKLIST_QUERY, {workId})
      .then((result) => { if (current) setData({...result, assets: latestAssets(result.assets)}) })
      .catch(() => undefined)
    load()
    let timer: ReturnType<typeof setTimeout> | undefined
    const subscription = client
      .listen(`*[(_type == "mediaItem" && project._ref == $workId) || _id in ["workPage", "drafts.workPage"]]`, {workId}, {includeResult: false, visibility: 'query'})
      .subscribe(() => {
        clearTimeout(timer)
        timer = setTimeout(load, 400)
      })
    return () => {
      current = false
      clearTimeout(timer)
      subscription.unsubscribe()
    }
  }, [client, workId])
  return data
}

function ProjectChecklist(props: ObjectInputProps) {
  const value = props.value as Record<string, unknown> | undefined
  const id = typeof value?._id === 'string' ? value._id : ''
  const workId = id.replace(/^drafts\./u, '')
  const data = useChecklistData(workId)
  const router = useRouter()
  const items = useMemo(() => (data ? projectReadinessItems(value, data.assets) : []), [data, value])
  if (!value || !data) return null

  const hasDraft = id.startsWith('drafts.')
  const page = projectPage(value)
  const openTab = (tab: keyof typeof READINESS_TAB_NAMES) => props.onFieldGroupSelect(tab)
  const openGallery = () => router.navigateIntent('edit', {id: 'workPage', type: 'workPage'})

  const cards = data.galleryCards
  const galleryNote = page === 'byLink' ? null : (
    <Flex gap={2} align="center">
      <Text size={1} muted><InfoOutlineIcon /></Text>
      <Box flex={1}>
        <Text size={1} muted>
          {cards > 0
            ? `In ${cards} homepage tile${cards === 1 ? '' : 's'}, opening ${page === 'notYet' ? 'a pop-up' : 'the page'}.`
            : page === 'notYet'
              ? 'Not on the homepage yet. Add a photo or film to the Front gallery.'
              : 'Not on the homepage; reached from other Project pages. Add a photo or film to the Front gallery.'}
        </Text>
      </Box>
      <Button mode="bleed" padding={2} fontSize={1} text="Open Front gallery" onClick={openGallery} />
    </Flex>
  )
  const launchNote = page === 'notYet' ? (
    <Flex gap={2} align="center">
      <Text size={1} muted><InfoOutlineIcon /></Text>
      <Box flex={1}>
        <Text size={1} muted>In progress: no page yet. Build it in the Project page tab, then set Project page to Live and Publish.</Text>
      </Box>
      <Button mode="bleed" padding={2} fontSize={1} text="Open Project page" onClick={() => props.onFieldGroupSelect('page')} />
    </Flex>
  ) : null

  if (items.length === 0) {
    return (
      <Card padding={3} radius={2} border tone="positive">
        <Stack gap={3}>
          <Flex gap={2} align="center">
            <Text size={1}><CheckmarkCircleIcon /></Text>
            <Text size={1} weight="semibold">
              {hasDraft
                ? 'Ready. Click Publish to send your changes to the website.'
                : page === 'byLink' ? 'On the website as a page shared by link only.' : 'On the website.'}
            </Text>
          </Flex>
          {galleryNote}
          {launchNote}
        </Stack>
      </Card>
    )
  }

  return (
    <Card padding={3} radius={2} border tone="caution">
      <Stack gap={3}>
        <Text size={1} weight="semibold">
          Before this can go on the website ({items.length} to do)
        </Text>
        <Stack gap={2} as="ul" style={{margin: 0, padding: 0, listStyle: 'none'}}>
          {items.map((item) => (
            <Flex key={item.text} as="li" gap={2} align="center">
              <Text size={1} muted><CircleIcon /></Text>
              <Box flex={1}><Text size={1}>{item.text}</Text></Box>
              {item.tab ? (
                <Button mode="bleed" padding={2} fontSize={1} text={`Open ${READINESS_TAB_NAMES[item.tab]}`} onClick={() => openTab(item.tab!)} />
              ) : null}
            </Flex>
          ))}
        </Stack>
        <Text size={1} muted>Then click Publish.</Text>
        {galleryNote}
        {launchNote}
      </Stack>
    </Card>
  )
}

/** The Project form with its checklist above the tabs. */
export function ProjectChecklistInput(props: ObjectInputProps) {
  return (
    <Stack gap={5}>
      <ProjectChecklist {...props} />
      {props.renderDefault(props)}
    </Stack>
  )
}
