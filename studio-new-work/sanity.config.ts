import {defineConfig} from 'sanity'
import {presentationTool} from 'sanity/presentation'
import {structureTool} from 'sanity/structure'
import {NewWorkIcon} from './components/NewWorkIcon'
import {hiddenPageBadge, workflowBadge} from './components/documentBadges'
import {guardWorkPageAssets} from './components/workPageGuard'
import {StartAtOverview} from './components/StartAtOverview'
import {schemaTypes} from './schemaTypes'
import {presentationResolve} from './presentation'
import {structure} from './structure'
import {SANITY_DATASET, SANITY_PROJECT_ID} from './sanity.constants'
import {theme} from './theme'
import {WEBSITE_URL} from './website'

const SINGLETONS = ['siteSettings', 'workPage', 'aboutPage', 'contactPage', 'footerSettings']
const CLIENT_HIDDEN_TYPES = ['note']
const CONFIGURED_PREVIEW_ORIGIN = process.env.SANITY_STUDIO_PREVIEW_ORIGIN
const PREVIEW_ORIGIN = CONFIGURED_PREVIEW_ORIGIN || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:4327' : undefined)

export default defineConfig({
  name: 'new-work',
  title: 'New Work',
  icon: NewWorkIcon,
  theme,

  projectId: SANITY_PROJECT_ID,
  dataset: SANITY_DATASET,

  plugins: [
    structureTool({structure, title: 'Website content', icon: NewWorkIcon}),
    ...(PREVIEW_ORIGIN
      ? [
          presentationTool({
            title: 'Website preview',
            resolve: presentationResolve,
            previewUrl: {origin: PREVIEW_ORIGIN},
          }),
        ]
      : []),
  ],

  studio: {components: {activeToolLayout: StartAtOverview}},

  releases: {enabled: false},
  scheduledDrafts: {enabled: false},
  tasks: {enabled: false},

  schema: {
    types: schemaTypes,
    templates: (previous) => [
      {
        id: 'work-feature',
        title: 'Feature project',
        description: 'The default. Each photo or film opens as a pop-up from the gallery; no page to build.',
        schemaType: 'work',
        value: {
          types: ['Photography'],
          template: 'feature',
          editorialStatus: 'draft',
          needsReview: false,
        },
      },
      {
        id: 'work-video',
        title: 'Video project',
        description: 'Opens on the film, then a few stills.',
        schemaType: 'work',
        value: {
          types: ['Film'],
          template: 'video',
          editorialStatus: 'draft',
          needsReview: false,
        },
      },
      {
        id: 'work-photo',
        title: 'Photo project',
        description: 'Opens on a lead photograph; the photographs form the page.',
        schemaType: 'work',
        value: {
          types: ['Photography'],
          template: 'photo',
          editorialStatus: 'draft',
          needsReview: false,
        },
      },
      {
        id: 'media-image',
        title: 'Image asset',
        schemaType: 'mediaItem',
        value: {
          kind: 'image',
          decorative: false,
        },
      },
      {
        id: 'media-video',
        title: 'Film or short loop',
        schemaType: 'mediaItem',
        value: {
          kind: 'video',
          decorative: false,
        },
      },
      // Offered by the "+" in Asset library → By project → a project, so the
      // new asset is already linked to it.
      {
        id: 'media-image-for-project',
        title: 'Image for this project',
        schemaType: 'mediaItem',
        parameters: [{name: 'projectId', type: 'string'}],
        value: ({projectId}: {projectId: string}) => ({
          kind: 'image',
          decorative: false,
          project: {_type: 'reference', _ref: projectId.replace(/^drafts\./u, ''), _weak: true},
        }),
      },
      {
        id: 'media-video-for-project',
        title: 'Film or short loop for this project',
        schemaType: 'mediaItem',
        parameters: [{name: 'projectId', type: 'string'}],
        value: ({projectId}: {projectId: string}) => ({
          kind: 'video',
          decorative: false,
          project: {_type: 'reference', _ref: projectId.replace(/^drafts\./u, ''), _weak: true},
        }),
      },
      {
        id: 'media-file',
        title: 'Brand or download file',
        schemaType: 'mediaItem',
        value: {
          kind: 'file',
          decorative: false,
        },
      },
      ...previous.filter(
        (template) =>
          !['work', 'mediaItem'].includes(template.schemaType) &&
          !SINGLETONS.includes(template.schemaType) &&
          !CLIENT_HIDDEN_TYPES.includes(template.schemaType),
      ),
    ],
  },

  document: {
    productionUrl: async (_previous, {document}) => {
      const slug = (document.slug as {current?: string} | undefined)?.current
      if (document._type === 'work' && slug) return `${WEBSITE_URL}work/${encodeURIComponent(slug)}`
      return document._type === 'contactPage' ? `${WEBSITE_URL}contact` : WEBSITE_URL
    },
    comments: {enabled: false},
    newDocumentOptions: (previous, {creationContext}) =>
      creationContext.type === 'global'
        ? previous.filter(
            (template) =>
              !SINGLETONS.includes(template.templateId) &&
              !CLIENT_HIDDEN_TYPES.includes(template.templateId) &&
              // Project-linked asset starters only make sense inside a project's list.
              !template.templateId.endsWith('-for-project'),
          )
        : previous,
    actions: (previous, context) => {
      if (SINGLETONS.includes(context.schemaType)) {
        return previous.filter((action) => !['delete', 'duplicate'].includes(action.action ?? ''))
      }
      if (context.schemaType === 'work') {
        return previous.map((action) => ['delete', 'unpublish'].includes(action.action ?? '') ? guardWorkPageAssets(action) : action)
      }
      return previous
    },
    badges: (previous, context) => {
      if (context.schemaType === 'work') return [workflowBadge, hiddenPageBadge, ...previous]
      return previous
    },
  },
})
