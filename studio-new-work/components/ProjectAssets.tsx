import {AddIcon} from '@sanity/icons/Add'
import {PlayIcon} from '@sanity/icons/Play'
import {UploadIcon} from '@sanity/icons/Upload'
import {Badge, Box, Button, Card, Flex, Grid, Spinner, Stack, Text} from '@sanity/ui'
import {useCallback, useEffect, useMemo, useRef, useState, type DragEvent} from 'react'
import {
  useClient,
  useDocumentOperation,
  useEditState,
  useFormValue,
  type SanityClient,
  type StringInputProps,
} from 'sanity'
import {useRouter} from 'sanity/router'
import {usePaneRouter} from 'sanity/structure'
import {SANITY_API_VERSION} from '../sanity.constants'
import {setOnDrafts} from './draftPatch'
import {LinkedText} from './LinkedText'

type AssetRow = {
  _id: string
  title?: string
  kind?: string
  alt?: string
  decorative?: boolean
  projectOrder?: number
  thumb?: string
}

type Asset = AssetRow & {id: string; draft: boolean; published: boolean}

const ASSETS_QUERY = `*[_type == "mediaItem" && project._ref == $projectId]{
  _id, title, kind, alt, decorative, projectOrder,
  "thumb": select(kind == "video" => poster.asset->url, image.asset->url)
}`

const publishedId = (id: string) => id.replace(/^drafts\./u, '')

/** Drafts and published copies folded into one entry per Asset, the draft winning. */
function fold(rows: AssetRow[]): Asset[] {
  const byId = new Map<string, Asset>()
  for (const row of rows) {
    const id = publishedId(row._id)
    const isDraft = row._id !== id
    const existing = byId.get(id)
    const entry: Asset = isDraft || !existing
      ? {...row, id, draft: isDraft || Boolean(existing?.draft), published: !isDraft || Boolean(existing?.published)}
      : {...existing, published: true}
    byId.set(id, entry)
  }
  return [...byId.values()].sort((a, b) => (a.projectOrder ?? 0) - (b.projectOrder ?? 0) || (a.title ?? '').localeCompare(b.title ?? ''))
}

/** Every Asset linked to the Project, kept current as they change. */
function useProjectAssets(client: SanityClient, projectId: string | undefined) {
  const [assets, setAssets] = useState<Asset[] | undefined>()
  const refresh = useCallback(() => {
    if (!projectId) return
    client.fetch<AssetRow[]>(ASSETS_QUERY, {projectId}).then((rows) => setAssets(fold(rows))).catch(() => setAssets([]))
  }, [client, projectId])
  useEffect(() => {
    refresh()
    if (!projectId) return undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const subscription = client
      .listen(`*[_type == "mediaItem" && project._ref == $projectId]`, {projectId}, {includeResult: false, visibility: 'query'})
      .subscribe(() => {
        clearTimeout(timer)
        timer = setTimeout(refresh, 400)
      })
    return () => {
      clearTimeout(timer)
      subscription.unsubscribe()
    }
  }, [client, projectId, refresh])
  return {assets, refresh}
}

const slugify = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/gu, '')
  .replace(/[^a-z0-9]+/gu, '-').replace(/^-+|-+$/gu, '').slice(0, 80) || 'asset'

const titleFromFile = (name: string) => name.replace(/\.[a-z0-9]+$/iu, '').replace(/[_-]+/gu, ' ').trim() || 'Photo'

/** One Asset tile: its picture, what still needs doing, and its description. */
function AssetTile({asset, index, onOpen, dragProps}: {
  asset: Asset
  index: number
  onOpen: () => void
  dragProps: Record<string, unknown>
}) {
  const editState = useEditState(asset.id, 'mediaItem', 'low')
  const {patch} = useDocumentOperation(asset.id, 'mediaItem')
  const doc = (editState.draft ?? editState.published ?? asset) as Partial<AssetRow>
  const needsDescription = asset.kind !== 'file' && doc.decorative !== true && !(typeof doc.alt === 'string' && doc.alt.trim())
  return (
    <Card radius={2} border overflow="hidden" {...dragProps} style={{cursor: 'grab'}}>
      <Box style={{position: 'relative', aspectRatio: '4 / 5', background: 'var(--card-code-bg-color, rgba(128,128,128,.12))'}}>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Open ${asset.title ?? 'Asset'}`}
          style={{all: 'unset', position: 'absolute', inset: 0, cursor: 'pointer'}}
        >
          {asset.thumb ? (
            <img
              src={`${asset.thumb}?w=400&h=500&fit=crop&auto=format`}
              alt=""
              draggable={false}
              style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}}
            />
          ) : (
            <Flex align="center" justify="center" style={{height: '100%'}}>
              <Text size={1} muted>{asset.kind === 'video' ? 'Add a poster' : 'Add a picture'}</Text>
            </Flex>
          )}
        </button>
        <Flex gap={1} wrap="wrap" style={{position: 'absolute', top: 8, left: 8, right: 8, pointerEvents: 'none'}}>
          {index === 0 ? <Badge tone="primary" fontSize={0}>Opening image</Badge> : null}
          {asset.kind === 'video' ? <Badge fontSize={0}><Flex gap={1} align="center"><PlayIcon />Film</Flex></Badge> : null}
          {!asset.published ? <Badge tone="caution" fontSize={0}>Not published</Badge>
            : asset.draft ? <Badge tone="caution" fontSize={0}>Changes</Badge> : null}
        </Flex>
      </Box>
      <Stack gap={2} padding={2}>
        <Text size={1} weight="medium" textOverflow="ellipsis">{asset.title || 'Untitled'}</Text>
        {asset.kind === 'file' ? null : (
          <Box style={{outline: needsDescription ? '1px solid var(--card-badge-caution-dot-color, #e5a00d)' : undefined, borderRadius: 3}}>
            <LinkedText
              value={typeof doc.alt === 'string' ? doc.alt : ''}
              placeholder={doc.decorative ? 'Decorative' : 'Describe what someone would see'}
              onCommit={(next) => patch.execute([next ? {set: {alt: next}} : {unset: ['alt']}])}
            />
          </Box>
        )}
      </Stack>
    </Card>
  )
}

/**
 * The Project's photos and films as a picture grid. Drop pictures here to add
 * them as Assets of this Project; drag tiles to set their order (the first is
 * the opening image); describe each one on its tile; click a tile to open it.
 */
export function ProjectAssetsInput(props: StringInputProps) {
  const client = useClient({apiVersion: SANITY_API_VERSION}).withConfig({perspective: 'raw'})
  const formId = useFormValue(['_id']) as string | undefined
  const projectId = formId ? publishedId(formId) : undefined
  const {assets, refresh} = useProjectAssets(client, projectId)
  const pane = usePaneRouter()
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropping, setDropping] = useState(false)
  const nextOrder = useMemo(() => (assets ?? []).reduce((max, asset) => Math.max(max, (asset.projectOrder ?? 0) + 1), 0), [assets])

  // Opens the Asset in a pane beside this Project, as a reference would,
  // without a reference field behind it.
  const open = (id: string) => router.navigate({
    panes: [...pane.routerPanesState.slice(0, pane.groupIndex + 1), [{id, params: {type: 'mediaItem'}}]],
  })

  const uniqueSlug = async (base: string, taken: Set<string>) => {
    let slug = base
    for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`
    taken.add(slug)
    return slug
  }

  const takenSlugs = () => client.fetch<string[]>(`*[_type == "mediaItem" && defined(slug.current)].slug.current`).then((slugs) => new Set(slugs))

  const addFiles = async (files: File[]) => {
    const pictures = files.filter((file) => file.type.startsWith('image/'))
    if (!projectId || pictures.length === 0) {
      if (files.length) setError('Only pictures can be dropped here. Add a film with Add film.')
      return
    }
    setError(null)
    try {
      const taken = await takenSlugs()
      for (const [index, file] of pictures.entries()) {
        setBusy(`Uploading ${index + 1} of ${pictures.length}…`)
        const uploaded = await client.assets.upload('image', file, {filename: file.name})
        const title = titleFromFile(file.name)
        await client.create({
          _id: `drafts.${crypto.randomUUID()}`,
          _type: 'mediaItem',
          title,
          slug: {_type: 'slug', current: await uniqueSlug(slugify(title), taken)},
          kind: 'image',
          image: {_type: 'image', asset: {_type: 'reference', _ref: uploaded._id}},
          project: {_type: 'reference', _ref: projectId, _weak: true},
          projectOrder: nextOrder + index,
          decorative: false,
        })
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The upload did not finish.')
    } finally {
      setBusy(null)
      refresh()
    }
  }

  const addFilm = async () => {
    if (!projectId) return
    setBusy('Adding a film…')
    try {
      const id = crypto.randomUUID()
      await client.create({
        _id: `drafts.${id}`,
        _type: 'mediaItem',
        title: 'New film',
        slug: {_type: 'slug', current: await uniqueSlug('new-film', await takenSlugs())},
        kind: 'video',
        project: {_type: 'reference', _ref: projectId, _weak: true},
        projectOrder: nextOrder,
        decorative: false,
      })
      open(id)
    } finally {
      setBusy(null)
      refresh()
    }
  }

  /** Move one tile before another and renumber every Asset in the new order. */
  const reorder = async (fromId: string, toId: string) => {
    if (!assets || fromId === toId) return
    const order = assets.map((asset) => asset.id)
    const from = order.indexOf(fromId)
    order.splice(from, 1)
    order.splice(order.indexOf(toId) + (from <= assets.findIndex((asset) => asset.id === toId) ? 1 : 0), 0, fromId)
    const changed = order.filter((id, index) => assets.find((asset) => asset.id === id)?.projectOrder !== index)
    if (!changed.length) return
    setBusy('Saving the order…')
    try {
      await setOnDrafts(client, changed.map((id) => ({id, set: {projectOrder: order.indexOf(id)}})))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The new order was not saved.')
    } finally {
      setBusy(null)
      refresh()
    }
  }

  const onDropZone = (event: DragEvent) => {
    event.preventDefault()
    setDropping(false)
    if (event.dataTransfer.files.length) void addFiles([...event.dataTransfer.files])
  }

  if (!projectId || !assets) return <Flex padding={4} justify="center"><Spinner muted /></Flex>

  return (
    <Stack gap={4}>
      <Card
        padding={4}
        radius={2}
        border
        tone={dropping ? 'primary' : 'transparent'}
        style={{borderStyle: 'dashed'}}
        onDragOver={(event: DragEvent) => {
          if (event.dataTransfer.types.includes('Files')) {
            event.preventDefault()
            setDropping(true)
          }
        }}
        onDragLeave={() => setDropping(false)}
        onDrop={onDropZone}
      >
        <Flex align="center" gap={3} wrap="wrap">
          <Box flex={1} style={{minWidth: 200}}>
            <Text size={1} muted>
              {busy ?? 'Drop pictures here to add them to this Project. Drag tiles to reorder: the first is the opening image.'}
            </Text>
          </Box>
          <Button icon={UploadIcon} text="Add photos" mode="ghost" fontSize={1} disabled={Boolean(busy)} onClick={() => fileInput.current?.click()} />
          <Button icon={AddIcon} text="Add film" mode="ghost" fontSize={1} disabled={Boolean(busy)} onClick={() => void addFilm()} />
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(event) => {
              const files = [...(event.currentTarget.files ?? [])]
              event.currentTarget.value = ''
              void addFiles(files)
            }}
          />
        </Flex>
      </Card>
      {error ? <Card padding={3} radius={2} tone="critical" border><Text size={1}>{error}</Text></Card> : null}
      {assets.length === 0 ? (
        <Text size={1} muted>No photos or films yet.</Text>
      ) : (
        <Grid gridTemplateColumns={[2, 2, 3, 4]} gap={3}>
          {assets.map((asset, index) => (
            <AssetTile
              key={asset.id}
              asset={asset}
              index={index}
              onOpen={() => open(asset.id)}
              dragProps={{
                draggable: true,
                onDragStart: (event: DragEvent) => {
                  setDragId(asset.id)
                  event.dataTransfer.effectAllowed = 'move'
                },
                onDragOver: (event: DragEvent) => {
                  if (dragId) event.preventDefault()
                },
                onDrop: (event: DragEvent) => {
                  event.preventDefault()
                  event.stopPropagation()
                  if (dragId) void reorder(dragId, asset.id)
                  setDragId(null)
                },
                onDragEnd: () => setDragId(null),
              }}
            />
          ))}
        </Grid>
      )}
    </Stack>
  )
}
