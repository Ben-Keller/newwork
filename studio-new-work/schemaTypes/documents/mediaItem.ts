import {videoPosterInput} from '../../components/VideoPosterInput'
import {ImagesIcon} from '@sanity/icons/Images'
import {defineArrayMember, defineField, defineType, type ValidationContext} from 'sanity'
import {SANITY_API_VERSION} from '../../sanity.constants'
import {rightsApprovalFields} from '../objects/rightsFields'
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
  if (!ref) return `This Asset is on the Work page (${where}), so it needs a Project. Choose one, or remove the Asset from ${where} first.`
  const published = await context.getClient({apiVersion: SANITY_API_VERSION}).fetch<boolean>(
    'count(*[_id == $ref]) > 0',
    {ref: ref.replace(/^drafts\./u, '')},
  )
  return published
    ? true
    : `This Asset is on the Work page (${where}), so its Project must be published first. Publish the Project, then this Asset.`
}

/** Explains what the website will do with this Asset's current link. */
async function projectLinkWarning(value: unknown, context: ValidationContext): Promise<true | string> {
  const document = context.document as AssetDocument | undefined
  if (document?.kind === 'file') return true
  const id = String(document?._id ?? '').replace(/^drafts\./u, '')
  const ref = (value as {_ref?: string} | undefined)?._ref?.replace(/^drafts\./u, '')
  if (!ref) return 'Not on the website until it belongs to a Project.'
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
  title: 'Asset',
  type: 'document',
  icon: ImagesIcon,
  groups: [
    {name: 'content', title: 'Asset', default: true},
    {name: 'usage', title: 'Usage & credits'},
    // Every field in it is hidden.
    {name: 'internal', title: 'Internal', hidden: true},
    hiddenAllFieldsGroup,
  ],
  fields: [
    defineField({name: 'title', title: 'Asset title', type: 'string', group: 'content', description: 'For finding this Asset in the Studio; never shown on the website. To show a client name for this card, use Client label.', validation: (Rule) => Rule.required().max(140)}),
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
      description: 'The Project this Asset belongs to. Its gallery card opens that Project, and the website takes the client name from it.',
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
      name: 'clientLabel',
      title: 'Client label',
      type: 'string',
      group: 'content',
      description: 'Optional. Replaces the Project’s client on the train board and under the pop-up, for this card only.',
      hidden: ({document}) => document?.kind === 'file',
      validation: (Rule) => Rule.max(120),
    }),
    defineField({
      name: 'projectOrder',
      title: 'Order within project',
      type: 'number',
      group: 'content',
      description: 'The lowest number becomes the opening image or film of the Project page. Other assets appear on the page only when added under Project page sections.',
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
    defineField({name: 'poster', title: 'Video poster', type: 'image', group: 'content', options: {hotspot: true}, components: {input: videoPosterInput('videoUrl')}, hidden: ({document}) => document?.kind !== 'video'}),
    defineField({
      name: 'videoUrl',
      title: 'Vimeo or YouTube URL',
      type: 'url',
      group: 'content',
      description: 'Use a dedicated streaming service for production video.',
      hidden: ({document}) => document?.kind !== 'video',
      validation: (Rule) => Rule.uri({scheme: ['https']}),
    }),
    defineField({
      name: 'videoFile',
      title: 'Uploaded short loop',
      type: 'file',
      group: 'content',
      hidden: ({document}) => document?.kind !== 'video',
      description: 'For an existing short, silent loop. Use the Vimeo or YouTube field for a full film.',
      options: {accept: 'video/mp4,video/webm'},
    }),
    defineField({name: 'file', title: 'File', type: 'file', group: 'content', hidden: ({document}) => document?.kind !== 'file'}),
    defineField({name: 'alt', title: 'Accessibility description', type: 'string', group: 'usage', hidden: ({document}) => document?.decorative === true || document?.kind === 'file', validation: (Rule) => Rule.max(220)}),
    defineField({name: 'decorative', title: 'Decorative asset', type: 'boolean', group: 'usage', initialValue: false, description: 'Use only when the image adds no information and nearby text fully describes its meaning.'}),
    defineField({name: 'caption', title: 'Default caption', type: 'string', group: 'usage', description: 'Optional. Shown under the pop-up, and as the default caption elsewhere.', validation: (Rule) => Rule.max(320)}),
    defineField({name: 'credit', title: 'Default credit', type: 'string', group: 'usage', validation: (Rule) => Rule.max(160)}),
    defineField({
      name: 'sourceUrl',
      title: 'Original source',
      type: 'url',
      group: 'internal',
      description: 'Migration or provenance source. This is never displayed on the website.',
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
    ...rightsApprovalFields,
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
    select: {title: 'title', kind: 'kind', image: 'image', poster: 'poster', project: 'project.title', alt: 'alt', decorative: 'decorative'},
    prepare: ({title, kind, image, poster, project, alt, decorative}) => ({
      title: title || 'Untitled asset',
      subtitle: [
        kind === 'video' ? 'Video' : kind === 'file' ? 'File' : 'Image',
        project || 'Not assigned to a Project',
        kind !== 'file' && decorative !== true && !alt ? 'Needs description' : undefined,
      ].filter(Boolean).join(' · '),
      media: kind === 'video' ? poster : image,
    }),
  },
})
