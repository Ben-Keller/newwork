import {getCliClient} from 'sanity/cli'
import {SANITY_API_VERSION, SANITY_DATASET, SANITY_PROJECT_ID} from '../sanity.constants'

/*
 * Project pages now have two templates: Video and Photo. The website already
 * reads a stored "featured" value as Video when the project has film and as
 * Photo when it does not, so nothing is required for the site to work.
 *
 * Default (dry run): prints every Project with its stored and effective
 * template, and lists the Projects whose client is still empty ("Client
 * pending" on the board). Changes nothing.
 *
 * --apply: writes the effective template onto published Projects that still
 * store "featured". Only run this after the mapping has been reviewed and
 * explicitly approved. Projects with an open draft are skipped.
 */
type Row = {
  _id: string
  _rev: string
  title?: string
  slug?: string
  client?: string
  template?: string
  editorialStatus?: string
  hasFilm: boolean
  hasDraft: boolean
}

const effective = (row: Row): 'video' | 'photo' => {
  if (row.template === 'photo' || row.template === 'video') return row.template
  return row.hasFilm ? 'video' : 'photo'
}

async function main() {
  const args = new Set(process.argv.slice(2))
  const apply = args.has('--apply') && !args.has('--dry-run')
  const client = getCliClient({apiVersion: SANITY_API_VERSION}).withConfig({useCdn: false, perspective: 'raw'})
  if (client.config().projectId !== SANITY_PROJECT_ID || client.config().dataset !== SANITY_DATASET) throw new Error('Unexpected Sanity target.')
  const rows = await client.fetch<Row[]>(`*[_type == "work" && !(_id in path("drafts.**")) && !(_id in path("versions.**"))] | order(title asc){
    _id, _rev, title, "slug": slug.current, client, template, editorialStatus,
    "hasFilm": (cover.mediaType == "motion" && defined(cover.previewVideo))
      || count(contentBlocks[_type in ["heroVideo", "video"]]) > 0
      || count(*[_type == "mediaItem" && !(_id in path("drafts.**")) && project._ref == ^._id && kind == "video"]) > 0,
    "hasDraft": defined(*[_id == "drafts." + ^._id][0]._id)
  }`)

  const mapping = rows.map((row) => ({
    slug: row.slug || row._id,
    title: row.title || '(untitled)',
    client: row.client?.trim() || 'Client pending',
    stored: row.template || '(empty)',
    effective: effective(row),
    changes: row.template === 'featured',
    status: row.editorialStatus || '(none)',
  }))
  const pending = rows.filter((row) => !row.client?.trim())
  console.log(JSON.stringify({
    apply,
    project: SANITY_PROJECT_ID,
    dataset: SANITY_DATASET,
    templates: mapping,
    featuredToMigrate: mapping.filter((row) => row.changes).length,
    clientPending: pending.map((row) => ({slug: row.slug || row._id, title: row.title || '(untitled)', status: row.editorialStatus || '(none)'})),
  }, null, 2))
  if (!apply) return

  const targets = rows.filter((row) => row.template === 'featured' && !row.hasDraft)
  const skipped = rows.filter((row) => row.template === 'featured' && row.hasDraft)
  if (!targets.length) {
    console.log('No published Featured projects without drafts. Nothing changed.')
    return
  }
  const transaction = targets.reduce(
    (tx, row) => tx.patch(row._id, (patch) => patch.ifRevisionId(row._rev).set({template: effective(row)})),
    client.transaction(),
  )
  await transaction.commit({visibility: 'sync'})
  console.log(JSON.stringify({updated: targets.map((row) => [row.slug, effective(row)]), skippedWithDraft: skipped.map((row) => row.slug)}, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
