import {ProjectsIcon} from '@sanity/icons/Projects'
import {defineField, defineType} from 'sanity'
import {PlacementPreview} from '../../components/GalleryTile'
import {PlacementInput} from '../../components/PlacementInput'
import {SANITY_API_VERSION} from '../../sanity.constants'
import {projectPage} from '../projectPage'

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
      initialValue: 'standard',
      // Kept for stored values; every gallery card displays at the same size.
      hidden: true,
      options: {
        list: [
          {title: 'Standard', value: 'standard'},
          {title: 'Tall', value: 'tall'},
          {title: 'Large', value: 'large'},
          {title: 'Wide', value: 'wide'},
        ],
      },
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
  components: {input: PlacementInput, preview: PlacementPreview},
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
      pageStatus: 'asset.project.pageStatus',
      template: 'asset.project.template',
      unlisted: 'asset.project.unlisted',
    },
    prepare: ({title, media, fallbackMedia, asset, clientLabel, projectClient, btsCaption, placementKey, pageStatus, template, unlisted}) => ({
      title: btsCaption || title || 'Choose a gallery Asset',
      // Read by the grid tile caption (components/GalleryTile).
      client: clientLabel || projectClient,
      placementKey,
      // What the card opens, shown on gallery tiles.
      page: projectPage({pageStatus, template, unlisted}),
      // A Feature card's own client is what the gallery board shows.
      subtitle: clientLabel || asset,
      media: media || fallbackMedia,
    }),
  },
})
