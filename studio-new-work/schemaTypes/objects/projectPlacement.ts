import {ProjectsIcon} from '@sanity/icons/Projects'
import {defineField, defineType} from 'sanity'
import {PlacementPreview} from '../../components/GalleryTile'
import {PlacementInput} from '../../components/PlacementInput'
import {SANITY_API_VERSION} from '../../sanity.constants'

export const workPlacement = defineType({
  name: 'workPlacement',
  title: 'Front-gallery placement',
  type: 'object',
  icon: ProjectsIcon,
  fields: [
    defineField({name: 'btsCaption', title: 'Photo caption', type: 'string', description: 'Optional. Shown instead of the Project title under this photo.', hidden: ({path}) => !path.includes('behindTheScenes'), validation: Rule => Rule.max(100)}),
    defineField({
      name: 'asset',
      title: 'Gallery asset',
      type: 'reference',
      to: [{type: 'mediaItem'}],
      description: 'Any finished photo or film. In a Project, its tile leads there; in none yet, it opens a pop-up.',
      options: {
        disableNew: true,
        filter: 'kind in ["image", "video"] && brandFile != true',
      },
      validation: (Rule) => [Rule.required(), Rule.custom(async (value, context) => {
        if (!value || typeof value !== 'object' || !('_ref' in value)) return true
        const assetId = String((value as {_ref?: string})._ref || '').replace(/^drafts\./u, '')
        const eligible = await context.getClient({apiVersion: SANITY_API_VERSION}).fetch<boolean>(
          `count(*[
            _type == "mediaItem" &&
            _id == $assetId &&
            kind in ["image", "video"] &&
            select(kind == "image" => defined(image.asset), defined(poster.asset)) &&
            (decorative == true || length(coalesce(alt, "")) > 0)
          ]) > 0`,
          {assetId},
        )
        return eligible ? true : 'Not shown on the website until it is published with its picture and a description. Fix it, or remove this tile.'
      }).warning()],
    }),
    defineField({
      name: 'cardSize',
      title: 'Tile size',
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
      title: 'Tile style',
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
    },
    prepare: ({title, media, fallbackMedia, asset, clientLabel, projectClient, btsCaption, placementKey}) => ({
      title: btsCaption || title || clientLabel || asset || 'Choose a photo or film',
      // Read by the grid tile caption (components/GalleryTile).
      client: title ? clientLabel || projectClient : 'Not in a Project',
      placementKey,
      // An Asset's own client label is what the gallery board shows.
      subtitle: title ? clientLabel || asset : 'Not in a Project yet',
      media: media || fallbackMedia,
    }),
  },
})
