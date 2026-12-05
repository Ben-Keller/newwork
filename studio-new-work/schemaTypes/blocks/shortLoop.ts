import {PlayIcon} from '@sanity/icons/Play'
import {defineField, defineType} from 'sanity'
import {captionCreditFields, libraryMediaField} from './blockFields'

/** A short, silent loop from the Project's Photos & films. */
export const shortLoop = defineType({
  name: 'shortLoop',
  title: 'Loop',
  type: 'object',
  icon: PlayIcon,
  fields: [
    libraryMediaField('loop'),
    defineField({
      name: 'autoplayPolicy',
      title: 'Plays',
      type: 'string',
      initialValue: 'never',
      options: {list: [
        {title: 'When pressed', value: 'never'},
        {title: 'On its own, silently, when on screen', value: 'inViewMuted'},
      ], layout: 'radio'},
      validation: (Rule) => Rule.required(),
    }),
    ...captionCreditFields,
  ],
  preview: {
    select: {media: 'mediaItem.poster', title: 'caption', loop: 'mediaItem.title'},
    prepare: ({media, title, loop}) => ({title: title || loop || 'Loop', subtitle: 'Loop', media}),
  },
})
