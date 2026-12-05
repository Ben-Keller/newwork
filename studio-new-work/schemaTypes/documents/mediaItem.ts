import {HiddenPageInput} from '../../components/HiddenPageInput'
import {videoPosterInput} from '../../components/VideoPosterInput'
import {ImagesIcon} from '@sanity/icons/Images'
import {defineArrayMember, defineField, defineType, type ValidationContext} from 'sanity'
import {SANITY_API_VERSION} from '../../sanity.constants'
import {hiddenAllFieldsGroup} from '../clientGroups'

type AssetDocument = {_id?: string; kind?: string}

/** Website placements that need this Asset to belong to a published Project. */
async function workPagePlacements(context: ValidationContext): Promise<string[]> {
  const id = String((context.document as AssetDocument | undefined)?._id ?? '').replace(/^drafts\./u, '')
  if (!id) return []
  const pages = await context.getClient({apiVersion: SANITY_API_VERSION}).fetch<Array<{gallery: boolean; bts: boolean}>>(
    `*[_id in ["workPage", "drafts.workPage"]]{
      "gallery": $id in gallery[].asset._ref,
      "bts": $id in behindTheScenes[].asset._ref
    }`,
    {id},
  )
  const places = new Set<string>()
  for (const page of pages) {
    if (page.gallery) places.add('the Front gallery')
    if (page.bts) places.add('Behind the scenes')
  }
  return [...places]
}

/** Blocks Publish when a Work-page photo would lose its Project and break the website build. */
async function workPageLinkError(value: unknown, context: ValidationContext): Promise<true | string> {
  if ((context.document as AssetDocument | undefined)?.kind === 'file') return true
  const ref = (value as {_ref?: string} | undefined)?._ref
  const places = await workPagePlacements(context)
  if (!places.length) return true
  const where = places.join(' and ')
  // In no Project, it shows on its own and opens a pop-up.
  if (!ref) return true
  const published = await context.getClient({apiVersion: SANITY_API_VERSION}).fetch<boolean>(
    'count(*[_id == $ref]) > 0',
    {ref: ref.replace(/^drafts\./u, '')},
  )
  return published
    ? true
    : `This is on the Work page (${where}), so its Project must be published first. Publish the Project, then this.`
}

/** Explains what the website will do with this Asset's current link. */
async function projectLinkWarning(value: unknown, context: ValidationContext): Promise<true | string> {
  const document = context.document as AssetDocument | undefined
  if (document?.kind === 'file') return true
  const id = String(document?._id ?? '').replace(/^drafts\./u, '')
  const ref = (value as {_ref?: string} | undefined)?._ref?.replace(/^drafts\./u, '')
  if (!ref) return true
  const elsewhere = await context.getClient({apiVersion: SANITY_API_VERSION}).fetch<string[]>(
    `array::unique(*[_type == "work" && !(_id in [$ref, "drafts." + $ref]) && references($id)].title)`,
    {id, ref},
  )
  return elsewhere.length
    ? `Still shown in the Project page sections of ${elsewhere.map((title) => `"${title}"`).join(', ')}. Remove it there if it now belongs only to this Project.`
    : true
}

export const mediaItem = defineType({
  name: 'mediaItem',
  title: 'Photo or film',
  type: 'document',
  icon: ImagesIcon,
  groups: [
    {name: 'content', title: 'Details', default: true},
    {name: 'usage', title: 'Caption & credit'},
    // Every field in it is hidden.
    {name: 'internal', title: 'Internal', hidden: true},
    hiddenAllFieldsGroup,
  ],
  fields: [
    defineField({
      name: 'kind',
      title: 'Asset type',
      type: 'string',
      group: 'content',
      options: {list: [
        {title: 'Image', value: 'image'},
        {title: 'Film or short loop', value: 'video'},
        {title: 'Brand or download file', value: 'file'},
      ], layout: 'radio'},
      initialValue: 'image',
      hidden: true,
      readOnly: true,
      validation: (Rule) => Rule.required(),
    }),
    defineField({name: 'image', title: 'Image', type: 'image', group: 'content', options: {hotspot: true}, hidden: ({document}) => document?.kind !== 'image'}),
    defineField({
      name: 'videoUrl',
      title: 'Vimeo or YouTube URL',
      type: 'url',
      group: 'content',
      hidden: ({document}) => document?.kind !== 'video',
      validation: (Rule) => Rule.uri({scheme: ['https']}),
    }),
    defineField({
      name: 'videoFile',
      title: 'Uploaded short loop',
      type: 'file',
      group: 'content',
      hidden: ({document}) => document?.kind !== 'video',
      description: 'Only for a short, silent loop. Full films use the link above.',
      options: {accept: 'video/mp4,video/webm'},
    }),
    defineField({name: 'poster', title: 'Poster', type: 'image', group: 'content', options: {hotspot: true}, components: {input: videoPosterInput('videoUrl')}, hidden: ({document}) => document?.kind !== 'video'}),
    defineField({name: 'file', title: 'File', type: 'file', group: 'content', hidden: ({document}) => document?.kind !== 'file'}),
    defineField({name: 'alt', title: 'Description', type: 'string', group: 'content', description: 'What the picture shows, for people who cannot see it.', hidden: ({document}) => document?.decorative === true || document?.kind === 'file', validation: (Rule) => Rule.max(220)}),
    defineField({name: 'decorative', title: 'Decorative', type: 'boolean', group: 'content', initialValue: false, description: 'Only when the picture adds nothing the nearby text does not already say.'}),
    defineField({name: 'title', title: 'Title', type: 'string', group: 'content', description: 'For finding it in the Studio. Not shown on the website.', validation: (Rule) => Rule.required().max(140)}),
    defineField({
      name: 'slug',
      title: 'Asset URL name',
      type: 'slug',
      group: 'content',
      options: {source: 'title', maxLength: 96},
      hidden: ({value}) => Boolean((value as {current?: string} | undefined)?.current),
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'project',
      title: 'Project',
      type: 'reference',
      group: 'content',
      description: 'Optional. Its gallery tile opens this Project. Leave empty until you know: the tile then opens a pop-up.',
      to: [{type: 'work'}],
      // Weak, so an asset can be published before its new Project is.
      weak: true,
      // A Project made from here would exist only as a draft, which the
      // website cannot link to. Create Projects from Projects → +.
      options: {disableNew: true},
      validation: (Rule) => [
        Rule.custom(workPageLinkError),
        Rule.custom(projectLinkWarning).warning(),
      ],
    }),
    defineField({
      name: 'brandFile',
      title: 'Brand file',
      type: 'boolean',
      group: 'content',
      description: 'A logo, share image or other brand file rather than work. Kept in Asset library → Brand files, out of the gallery and Not in a Project.',
      hidden: ({document}) => Boolean(document?.project),
    }),
    defineField({
      name: 'hiddenPage',
      title: 'Hidden page',
      type: 'boolean',
      group: 'content',
      description: 'A page of its own to share by link, even if it is in no gallery. Never listed on the website or in search.',
      hidden: ({document}) => document?.kind === 'file' || document?.brandFile === true,
      components: {input: HiddenPageInput},
    }),
    defineField({
      name: 'clientLabel',
      title: 'Client label',
      type: 'string',
      group: 'content',
      description: 'Optional. The client the homepage shows for this tile, instead of its Project’s. Leave empty to show none.',
      hidden: ({document}) => document?.kind === 'file',
      validation: (Rule) => Rule.max(120),
    }),
    defineField({
      name: 'projectOrder',
      title: 'Order within project',
      type: 'number',
      group: 'content',
      description: 'The lowest number opens the Project page. Easier: drag the tiles in the Project’s Photos & films tab.',
      initialValue: 0,
      hidden: ({document}) => !document?.project,
      validation: (Rule) => [
        Rule.integer().min(0),
        Rule.custom((value, context) => (context.document as {project?: unknown})?.project && typeof value !== 'number'
          ? 'Set the order for this Project asset.'
          : true),
      ],
    }),
    defineField({
      name: 'migrationSourceKey',
      title: 'Migration source key',
      type: 'string',
      group: 'internal',
      hidden: true,
      readOnly: true,
      description: 'Stable import key used to update migrated assets without creating duplicates.',
    }),
    defineField({name: 'caption', title: 'Default caption', type: 'string', group: 'usage', description: 'Optional. Shown under the pop-up.', validation: (Rule) => Rule.max(320)}),
    defineField({name: 'credit', title: 'Default credit', type: 'string', group: 'usage', validation: (Rule) => Rule.max(160)}),
    defineField({
      name: 'sourceUrl',
      title: 'Original source',
      type: 'url',
      group: 'internal',
      description: 'Where it came from. Not shown on the website.',
      hidden: true,
      readOnly: true,
      deprecated: {reason: 'Preserved only as an internal migration record.'},
      validation: (Rule) => Rule.uri({scheme: ['http', 'https']}),
    }),
    defineField({
      name: 'tags',
      // Not read by the website.
      hidden: true,
      title: 'Tags',
      type: 'array',
      group: 'usage',
      of: [defineArrayMember({type: 'string'})],
      options: {layout: 'tags'},
      validation: (Rule) => Rule.unique(),
    }),
  ],
  initialValue: {kind: 'image', decorative: false},
  validation: (Rule) => Rule.custom((value) => {
    if (!value || typeof value !== 'object') return true
    const asset = value as {kind?: string; image?: unknown; poster?: unknown; videoUrl?: unknown; decorative?: boolean; alt?: unknown}
    if (asset.kind === 'image' && !asset.image) return 'Choose an image.'
    if (asset.kind === 'video' && !asset.videoUrl && !(asset as {videoFile?: unknown}).videoFile) return 'Add a Vimeo or YouTube URL, or choose an uploaded short loop.'
    if (asset.kind === 'file' && !(asset as {file?: unknown}).file) return 'Choose a file.'
    if (asset.kind !== 'file' && asset.decorative !== true && !(typeof asset.alt === 'string' && asset.alt.trim())) return 'Add an accessibility description or mark the asset decorative.'
    return true
  }),
  preview: {
    select: {title: 'title', kind: 'kind', image: 'image', poster: 'poster', project: 'project.title', clientLabel: 'clientLabel', alt: 'alt', decorative: 'decorative'},
    prepare: ({title, kind, image, poster, project, clientLabel, alt, decorative}) => ({
      title: title || 'Untitled asset',
      subtitle: [
        kind === 'video' ? 'Film' : kind === 'file' ? 'File' : 'Photo',
        project || (clientLabel ? `${clientLabel}, not in a Project` : 'Not in a Project'),
        kind !== 'file' && decorative !== true && !alt ? 'Needs description' : undefined,
      ].filter(Boolean).join(' · '),
      media: kind === 'video' ? poster : image,
    }),
  },
})
