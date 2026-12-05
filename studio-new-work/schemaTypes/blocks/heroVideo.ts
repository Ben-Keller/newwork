import {PlayIcon} from '@sanity/icons/Play'
import {defineType} from 'sanity'
import {captionCreditFields, libraryMediaField} from './blockFields'

/** A film from the Project's Photos & films, played on the page. */
export const heroVideo = defineType({
  name: 'heroVideo',
  title: 'Film',
  type: 'object',
  icon: PlayIcon,
  fields: [libraryMediaField('film'), ...captionCreditFields],
  preview: {
    select: {media: 'mediaItem.poster', title: 'caption', film: 'mediaItem.title'},
    prepare: ({media, title, film}) => ({title: title || film || 'Film', subtitle: 'Film', media}),
  },
})
