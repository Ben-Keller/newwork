import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'
import {documentIsVisible, isNonEmptyString} from '../validation'
import {captionCreditFields, internalSafetyFields, hiddenUnlessSet, hiddenWithLibraryPhoto, libraryMediaField} from './blockFields'
import {hiddenAllFieldsGroup, reviewRequiredGroup} from '../clientGroups'

export const heroImage = defineType({
  name: 'heroImage',
  title: 'Hero image',
  type: 'object',
  icon: ImageIcon,
  groups: [
    {name: 'content', title: 'Content', default: true},
    reviewRequiredGroup,
    hiddenAllFieldsGroup,
  ],
  fields: [
    libraryMediaField('image'),
    defineField({name: 'image', title: 'Image', type: 'editorialImage', group: 'content', hidden: hiddenUnlessSet, validation: (Rule) => Rule.custom((value, context) => value || (context.parent as {mediaItem?: unknown})?.mediaItem ? true : 'Choose one of this Project’s photos.')}),
    defineField({
      name: 'alt',
      title: 'Description',
      type: 'string',
      group: 'content',
      hidden: hiddenWithLibraryPhoto,
      validation: (Rule) =>
        Rule.custom((value, context) => {
          const parent = context.parent as {decorative?: boolean; mediaItem?: unknown}
          if (!documentIsVisible(context) || parent?.decorative === true || parent?.mediaItem) return true
          return isNonEmptyString(value) ? true : 'Describe what the picture shows.'
        }),
    }),
    defineField({name: 'decorative', title: 'Decorative duplicate', type: 'boolean', group: 'content', hidden: hiddenWithLibraryPhoto, initialValue: false}),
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
    ...internalSafetyFields,
  ],
  preview: {select: {media: 'image', title: 'caption'}, prepare: ({media, title}) => ({title: title || 'Hero image', media})},
})
