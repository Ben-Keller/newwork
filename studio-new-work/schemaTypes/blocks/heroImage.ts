import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'
import {captionCreditFields, libraryMediaField} from './blockFields'
import {hiddenAllFieldsGroup} from '../clientGroups'

export const heroImage = defineType({
  name: 'heroImage',
  title: 'Hero image',
  type: 'object',
  icon: ImageIcon,
  groups: [
    {name: 'content', title: 'Content', default: true},
    hiddenAllFieldsGroup,
  ],
  fields: [
    libraryMediaField('image'),
    defineField({
      name: 'displayWidth',
      title: 'Display width',
      type: 'string',
      group: 'content',
      initialValue: 'wide',
      options: {list: [
        {title: 'Contained', value: 'contained'},
        {title: 'Wide', value: 'wide'},
        {title: 'Full bleed', value: 'fullBleed'},
      ]},
      validation: (Rule) => Rule.required(),
    }),
    ...captionCreditFields,
  ],
  preview: {
    select: {media: 'mediaItem.image', title: 'caption', alt: 'mediaItem.alt'},
    prepare: ({media, title, alt}) => ({title: title || alt || 'Hero image', media}),
  },
})
