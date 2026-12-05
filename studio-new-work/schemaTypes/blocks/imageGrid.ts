import {ImagesIcon} from '@sanity/icons/Images'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {captionCreditFields} from './blockFields'

/** Two to eight photos side by side. */
export const imageGrid = defineType({
  name: 'imageGrid',
  title: 'Photos',
  type: 'object',
  icon: ImagesIcon,
  fields: [
    defineField({
      name: 'images',
      title: 'Photos',
      type: 'array',
      of: [defineArrayMember({type: 'imageItem'})],
      validation: (Rule) => Rule.required().min(2).max(8),
    }),
    defineField({
      name: 'desktopColumns',
      title: 'Columns',
      description: 'Across a computer screen. Phones stack them. Use 2 for a pair.',
      type: 'number',
      initialValue: 3,
      options: {list: [2, 3], layout: 'radio'},
      validation: (Rule) => Rule.required().integer().min(2).max(3),
    }),
    defineField({
      name: 'mobileLayout',
      title: 'Mobile layout',
      type: 'string',
      initialValue: 'stack',
      hidden: true,
      readOnly: true,
      options: {list: [{title: 'Stack', value: 'stack'}]},
    }),
    ...captionCreditFields,
  ],
  preview: {
    select: {media: 'images.0.mediaItem.image', count: 'images.length', title: 'caption'},
    prepare: ({media, count, title}) => ({title: title || 'Photos', subtitle: count ? `${count} photos` : undefined, media}),
  },
})
