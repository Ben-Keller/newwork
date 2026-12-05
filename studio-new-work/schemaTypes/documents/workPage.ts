import {HomeIcon} from '@sanity/icons/Home'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {collectBlockingSafetyFlags, isRecord, wordCount} from '../validation'
import {hiddenAllFieldsGroup} from '../clientGroups'
import {galleryGrid} from '../../components/GalleryTile'
import {DefaultOnInput} from '../../components/DefaultOnInput'

function uniqueGalleryAssets(value: unknown): true | string {
  if (!Array.isArray(value)) return true
  const assetIds = value.flatMap((placement) => (
    isRecord(placement) && isRecord(placement.asset) && typeof placement.asset._ref === 'string'
      ? [placement.asset._ref]
      : []
  ))
  return new Set(assetIds).size === assetIds.length
    ? true
    : 'This photo or film is already in the gallery. Each can appear once.'
}

/**
 * The gallery grids always show every tile: the Studio's "Show all items"
 * collapse would hide the order the client is arranging.
 */
const GRID_OPTIONS = {layout: 'grid' as const, collapseItemsAfter: false as const}
export const workPage = defineType({
  name: 'workPage',
  title: 'Work page',
  type: 'document',
  icon: HomeIcon,
  groups: [
    // Opens on the gallery: it is what editors change most.
    {name: 'gallery', title: 'Front gallery', default: true},
    {name: 'splash', title: 'Opening splash'},
    {name: 'ticker', title: 'Homepage ticker'},
    {name: 'bts', title: 'Behind the scenes'},
    {name: 'modules', title: 'Reel'},
    {name: 'seo', title: 'Search & sharing'},
    hiddenAllFieldsGroup,
  ],
  fields: [
    defineField({name: 'galleryCount', title: 'Gallery tiles shown', type: 'number', group: 'gallery', initialValue: 16, description: 'How many tiles the homepage shows. Multiples of four fill whole rows.', validation: Rule => Rule.integer().min(1).max(40)}),
    defineField({name: 'showBts', title: 'Show Behind the scenes', type: 'boolean', group: 'bts', initialValue: true, components: {input: DefaultOnInput}, description: 'Turn off to hide the section. Its photos are kept.'}),
    defineField({name: 'btsCount', title: 'BTS photos shown', type: 'number', group: 'bts', initialValue: 12, description: 'How many photos the pinboard shows.', validation: Rule => Rule.integer().min(1).max(24)}),
    defineField({name: 'behindTheScenes', title: 'Pinboard photographs', type: 'array', group: 'bts', description: 'Drag to reorder. Photos past the number shown wait, dimmed.', of: [defineArrayMember({type: 'workPlacement'})], components: {input: galleryGrid({countField: 'btsCount', defaultCount: 12})}, options: GRID_OPTIONS, validation: Rule => Rule.custom(uniqueGalleryAssets)}),
    defineField({name: 'btsArtworks', title: 'Pinboard artwork', type: 'array', group: 'bts', of: [defineArrayMember({type: 'btsArtwork'})], options: GRID_OPTIONS, description: 'Sketches pinned between the photos. Open one to set where it sits, its size and tilt.'}),
    defineField({name: 'btsUseFallback', hidden: true, title: 'Use portfolio photos when empty', type: 'boolean', group: 'bts', initialValue: true, description: 'Turn off to hide the section until you select BTS photographs. Unset keeps the existing portfolio fallback.'}),
    defineField({name: 'splash', title: 'Opening splash', type: 'splashSettings', group: 'splash'}),
    defineField({name: 'oliverRevision', title: 'Revision migration', type: 'string', hidden: true, readOnly: true}),
    defineField({
      name: 'introName',
      title: 'Contact page brand label',
      type: 'string',
      description: 'Not shown on the website (removed from the Contact page, December 2026).',
      initialValue: 'New Work',
      hidden: true,
      validation: (Rule) => Rule.max(40),
    }),
    defineField({
      name: 'manifesto',
      hidden: true,
      readOnly: true,
      deprecated: {reason: 'The current website does not display this legacy statement.'},
      title: 'Work-page statement',
      type: 'string',
      description: 'Aim for one specific line of 8–18 words.',
      validation: (Rule) => [
        Rule.max(160),
        Rule.custom((value) => {
          const count = wordCount(value)
          return count === 0 || (count >= 8 && count <= 18)
            ? true
            : 'The recommended length is 8–18 words.'
        }).warning(),
      ],
    }),
    defineField({
      name: 'gallery',
      title: 'Front gallery',
      type: 'array',
      group: 'gallery',
      description: 'Drag to reorder. Tiles past the number shown wait below as reserve, dimmed. Click a tile to edit its Project.',
      of: [defineArrayMember({type: 'workPlacement'})],
      components: {input: galleryGrid({countField: 'galleryCount', defaultCount: 16, homepage: true})},
      options: GRID_OPTIONS,
      validation: (Rule) => Rule.required().min(1).custom(uniqueGalleryAssets),
    }),
    defineField({name: 'galleryReserve', hidden: true, title: 'Reserve gallery assets', type: 'array', group: 'gallery', description: 'Saved placements that are not shown on the homepage. To use one, replace an item in Front gallery with the same Asset.', of: [defineArrayMember({type: 'workPlacement'})], components: {input: galleryGrid()}, options: GRID_OPTIONS}),
    defineField({name: 'tickerWords', title: 'Ticker messages', type: 'array', group: 'ticker', description: 'Short lines that take turns with the city clocks.', of: [defineArrayMember({type: 'string', validation: (Rule) => Rule.required().max(60)})], initialValue: ['Film + photo', 'In production'], validation: (Rule) => Rule.min(1).max(12)}),
    defineField({name: 'tickerCities', title: 'City clocks', type: 'array', group: 'ticker', description: 'Local times shown between the messages. Leave empty for messages only.', of: [defineArrayMember({type: 'string', options: {list: [{title: 'San Francisco', value: 'sf'}, {title: 'Los Angeles', value: 'la'}, {title: 'New York', value: 'nyc'}]}})], initialValue: ['sf', 'la', 'nyc'], validation: (Rule) => Rule.unique().max(3)}),
    defineField({name: 'btsShowCaptions', hidden: true, title: 'Show photo captions', type: 'boolean', group: 'bts', initialValue: true, description: 'Unset keeps captions visible.'}),
    defineField({name: 'btsShowNumbers', hidden: true, title: 'Show photo numbers', type: 'boolean', group: 'bts', initialValue: true, description: 'Numbers appear alongside captions. Unset keeps them visible.'}),
    defineField({name: 'btsArtworkMode', hidden: true, title: 'Pinboard artwork', type: 'string', group: 'bts', initialValue: 'default', options: {list: [{title: 'Original storyboard', value: 'default'}, {title: 'Custom artwork', value: 'custom'}, {title: 'No artwork', value: 'none'}], layout: 'radio'}, description: 'Custom artwork replaces the original storyboard; add as many pieces as needed below.'}),
    defineField({name: 'btsHeading', title: 'Section heading', type: 'string', group: 'bts', description: 'A first word of “Behind” is drawn in outline.', initialValue: 'Behind the scenes', validation: (Rule) => Rule.max(60)}),
    defineField({name: 'btsSubtitle', title: 'Small caption', type: 'string', group: 'bts', description: 'Optional line under the heading.', validation: (Rule) => Rule.max(60)}),
    defineField({
      name: 'reel',
      title: 'Reel',
      type: 'reelSettings',
      group: 'modules',
      initialValue: {enabled: false, startMuted: true, aspectRatio: '16:9'},
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'notesEnabled',
      title: 'Show Notes on the website',
      type: 'boolean',
      group: 'modules',
      initialValue: false,
      hidden: true,
      readOnly: true,
      deprecated: {reason: 'Notes are not part of the current client website workflow.'},
    }),
    defineField({name: 'seo', title: 'Work-page SEO', type: 'seoFields', group: 'seo'}),
  ],
  initialValue: {
    introName: 'New Work',
    reel: {enabled: false, startMuted: true, aspectRatio: '16:9'},
    notesEnabled: false,
  },
  validation: (Rule) => Rule.custom((value) => {
    if (!isRecord(value)) return true
    const reel = isRecord(value.reel) && value.reel.visible !== false && value.reel.enabled === true ? value.reel : undefined
    const blockers = collectBlockingSafetyFlags({reel, splash: value.splash, seo: value.seo, btsArtworks: value.btsArtworkMode === 'custom' && Array.isArray(value.btsArtworks) ? value.btsArtworks.filter(item => !isRecord(item) || item.hidden !== true) : undefined})
    return blockers.length
      ? `Clear Work-page publication flags: ${blockers.join(', ')}.`
      : true
  }),
  preview: {
    prepare: () => ({title: 'Work page', subtitle: 'Opening copy, Work order and reel'}),
  },
})
