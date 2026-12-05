import {ProjectsIcon} from '@sanity/icons/Projects'
import {defineField, defineType} from 'sanity'
import {PlacementPreview} from '../../components/GalleryTile'
import {SANITY_API_VERSION} from '../../sanity.constants'

export const workPlacement = defineType({
  name: 'workPlacement',
  title: 'Front-gallery placement',
  type: 'object',
  icon: ProjectsIcon,
  fields: [
    defineField({name: 'btsCaption', title: 'Photo caption', type: 'string', description: 'Optional. Replaces the project title beneath this BTS photo.', hidden: ({path}) => !path.includes('behindTheScenes'), validation: Rule => Rule.max(100)}),
    defineField({
      name: 'asset',
      title: 'Gallery asset',
      type: 'reference',
      to: [{type: 'mediaItem'}],
      description: 'Choose any complete image or video Asset. Its linked Project controls the destination page.',
      options: {
        disableNew: true,
        filter: 'kind in ["image", "video"] && defined(project)',
      },
      validation: (Rule) => [Rule.required(), Rule.custom(async (value, context) => {
        if (!value || typeof value !== 'object' || !('_ref' in value)) return true
        const assetId = String((value as {_ref?: string})._ref || '').replace(/^drafts\./u, '')
        const eligible = await context.getClient({apiVersion: SANITY_API_VERSION}).fetch<boolean>(
          `count(*[
            _type == "mediaItem" &&
            _id == $assetId &&
            defined(project) &&
            kind in ["image", "video"] &&
            select(kind == "image" => defined(image.asset), defined(poster.asset)) &&
            (decorative == true || length(coalesce(alt, "")) > 0)
          ]) > 0`,
          {assetId},
        )
        return eligible ? true : 'Not shown on the website: this Asset needs a linked Project, its image or poster, and an accessibility description. Fix the Asset, or remove this entry.'
      }).warning()],
    }),
    defineField({
      name: 'cardSize',
      title: 'Card size',
      type: 'string',
      description: 'Standard sits in the staggered four-column grid. Wide spans the full row. Tall and Large currently display as Standard.',
      initialValue: 'standard',
      // BTS photographs use the fixed pinboard layout, so size has no effect there.
      hidden: ({path}) => path.some((segment) => segment === 'behindTheScenes'),
      options: {
        list: [
          {title: 'Standard', value: 'standard'},
          {title: 'Tall (displays as Standard)', value: 'tall'},
          {title: 'Large (displays as Standard)', value: 'large'},
          {title: 'Wide: full row', value: 'wide'},
        ],
        layout: 'radio',
      },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'treatment',
      title: 'Card treatment',
      type: 'string',
      initialValue: 'standard',
      // Kept for stored values; the website does not style treatments at present.
      hidden: true,
      options: {
        list: [
          {title: 'Standard', value: 'standard'},
          {title: 'Masked', value: 'masked'},
          {title: 'Framed', value: 'framed'},
          {title: 'Poster', value: 'poster'},
        ],
        layout: 'radio',
      },
      validation: (Rule) => Rule.required(),
    }),
  ],
  components: {preview: PlacementPreview},
  preview: {
    select: {
      title: 'asset.project.title',
      media: 'asset.image',
      fallbackMedia: 'asset.poster',
      asset: 'asset.title',
      clientLabel: 'asset.clientLabel',
      projectClient: 'asset.project.client',
      btsCaption: 'btsCaption',
      placementKey: '_key',
      size: 'cardSize',
    },
    prepare: ({title, media, fallbackMedia, asset, clientLabel, projectClient, btsCaption, placementKey, size}) => ({
      title: btsCaption || title || 'Choose a gallery Asset',
      // Read by the grid tile caption (components/GalleryTile).
      client: clientLabel || projectClient,
      placementKey,
      // A Feature card's own client is what the gallery board shows.
      subtitle: [clientLabel || asset, size === 'wide' ? 'Wide: full row' : undefined]
        .filter(Boolean)
        .join(' · '),
      media: media || fallbackMedia,
    }),
  },
})
