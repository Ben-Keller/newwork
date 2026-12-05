import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'
import {libraryMediaField} from '../blocks/blockFields'

export const imageItem = defineType({
  name: 'imageItem',
  title: 'Image',
  type: 'object',
  icon: ImageIcon,
  fields: [
    {...libraryMediaField('image'), group: undefined},
    defineField({name: 'caption', title: 'Caption', type: 'string'}),
    defineField({name: 'credit', title: 'Credit', type: 'string'}),
  ],
  preview: {
    select: {media: 'mediaItem.image', title: 'caption', alt: 'mediaItem.alt'},
    prepare: ({media, title, alt}) => ({media, title: title || alt || 'Choose a photo'}),
  },
})
