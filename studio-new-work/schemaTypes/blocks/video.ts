import {PlayIcon} from '@sanity/icons/Play'
import {defineField, defineType} from 'sanity'
import {captionCreditFields, videoSourceFields} from './blockFields'
import {hiddenAllFieldsGroup} from '../clientGroups'

export const video = defineType({
  name: 'video',
  title: 'Video',
  type: 'object',
  icon: PlayIcon,
  groups: [
    {name: 'content', title: 'Content', default: true},
    hiddenAllFieldsGroup,
  ],
  fields: [
    ...videoSourceFields,
    defineField({
      name: 'autoplay',
      // Not read by the website.
      hidden: true,
      title: 'Autoplay',
      type: 'boolean',
      group: 'content',
      initialValue: false,
      description: 'Defaults off. The site always disables sound on any permitted autoplay path.',
    }),
    ...captionCreditFields,
  ],
  preview: {select: {media: 'poster', title: 'caption'}, prepare: ({media, title}) => ({title: title || 'Video', media})},
})
