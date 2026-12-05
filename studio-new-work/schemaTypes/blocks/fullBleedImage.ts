import {ImageIcon} from '@sanity/icons/Image'
import {defineType} from 'sanity'
import {captionCreditFields, libraryMediaField} from './blockFields'
import {hiddenAllFieldsGroup} from '../clientGroups'

export const fullBleedImage = defineType({
  name: 'fullBleedImage',
  title: 'Full-bleed image',
  type: 'object',
  icon: ImageIcon,
  groups: [
    {name: 'content', title: 'Content', default: true},
    hiddenAllFieldsGroup,
  ],
  fields: [
    libraryMediaField('image'),
    ...captionCreditFields,
  ],
  preview: {
    select: {media: 'mediaItem.image', title: 'caption', alt: 'mediaItem.alt'},
    prepare: ({media, title, alt}) => ({title: title || alt || 'Full-bleed image', media}),
  },
})
