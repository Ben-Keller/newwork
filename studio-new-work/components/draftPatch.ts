import type {SanityClient} from 'sanity'

const SYSTEM_FIELDS = new Set(['_rev', '_updatedAt', '_createdAt'])

/**
 * Set fields on several documents' drafts in one transaction, starting a
 * draft from the published copy where there is none yet: the same as typing
 * in the document, so the change waits for Publish.
 */
export async function setOnDrafts(
  client: SanityClient,
  changes: Array<{id: string; set: Record<string, unknown>}>,
): Promise<void> {
  if (!changes.length) return
  const raw = client.withConfig({perspective: 'raw'})
  const ids = changes.map((change) => change.id.replace(/^drafts\./u, ''))
  const docs = await raw.fetch<Array<Record<string, unknown> & {_id: string; _type: string}>>(
    `*[_id in $ids]`,
    {ids: ids.flatMap((id) => [id, `drafts.${id}`])},
  )
  const transaction = raw.transaction()
  changes.forEach((change, index) => {
    const id = ids[index]
    const draftId = `drafts.${id}`
    const published = docs.find((doc) => doc._id === id)
    if (!docs.some((doc) => doc._id === draftId) && published) {
      const copy = Object.fromEntries(Object.entries(published).filter(([key]) => !SYSTEM_FIELDS.has(key)))
      transaction.createIfNotExists({...copy, _id: draftId, _type: published._type})
    }
    transaction.patch(draftId, (patch) => patch.set(change.set))
  })
  await transaction.commit()
}
