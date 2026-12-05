import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'
import {BrandAssetInput} from '../../components/BrandAssetInput'
import {hasAssetReference, isBrandFileAssetReference, isRecord} from '../validation'

export const brandAsset = defineType({
  name: 'brandAsset',
  title: 'Brand asset',
  type: 'object',
  icon: ImageIcon,
  // Width, height and format are worked out from the file (BrandAssetInput).
  components: {input: BrandAssetInput},
  fields: [
    defineField({name: 'width', hidden: true, title: 'Artwork width', type: 'number', description: 'For SVG files, use the viewBox width to preserve the logo proportions.', validation: (Rule) => Rule.positive()}),
    defineField({name: 'height', hidden: true, title: 'Artwork height', type: 'number', description: 'For SVG files, use the viewBox height.', validation: (Rule) => Rule.positive()}),
    defineField({
      name: 'format',
      title: 'Format',
      type: 'string',
      hidden: true,
      initialValue: 'image',
      options: {
        list: [
          {title: 'PNG/image', value: 'image'},
          {title: 'SVG/file', value: 'file'},
        ],
        layout: 'radio',
      },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'image',
      title: 'Logo (PNG)',
      type: 'editorialImage',
      hidden: ({parent}) => parent?.format !== 'image',
    }),
    defineField({
      name: 'file',
      title: 'Logo (SVG)',
      type: 'editorialFile',
      hidden: ({parent}) => parent?.format !== 'file',
    }),
  ],
  validation: (Rule) =>
    Rule.custom((value) => {
      if (!isRecord(value)) return true
      if (value.format === 'image') return hasAssetReference(value.image) ? true : 'Choose an image.'
      if (value.format === 'file') return isBrandFileAssetReference(value.file) ? true : 'Choose an SVG or PNG file.'
      return 'Choose a brand asset format.'
    }),
})
