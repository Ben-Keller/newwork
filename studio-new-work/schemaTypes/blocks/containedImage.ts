import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'
import {captionCreditFields, libraryMediaField} from './blockFields'

/** One photo from the Project's Photos & films. */
export const containedImage = defineType({
  name: 'containedImage',
  title: 'Photo',
  type: 'object',
  icon: ImageIcon,
  fields: [
    libraryMediaField('image'),
    defineField({
      name: 'width',
      title: 'Width',
      type: 'string',
      initialValue: 'wide',
      options: {list: [
        {title: 'Narrow', value: 'narrow'},
        {title: 'Medium', value: 'medium'},
        {title: 'Wide', value: 'wide'},
      ]},
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'alignment',
      title: 'Alignment',
      type: 'string',
      initialValue: 'center',
      options: {list: [
        {title: 'Left', value: 'left'},
        {title: 'Center', value: 'center'},
        {title: 'Right', value: 'right'},
      ], layout: 'radio'},
      validation: (Rule) => Rule.required(),
    }),
    ...captionCreditFields,
  ],
  preview: {
    select: {media: 'mediaItem.image', title: 'caption', alt: 'mediaItem.alt', width: 'width'},
    prepare: ({media, title, alt, width}) => ({title: title || alt || 'Photo', subtitle: width, media}),
  },
})
