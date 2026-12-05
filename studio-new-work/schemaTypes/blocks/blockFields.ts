import {videoPosterInput} from '../../components/VideoPosterInput'
import {defineField} from 'sanity'
import {
  isApprovedHostedMediaUrl,
  isApprovedWatchUrl,
  isPlayableVideoAssetReference,
  isWebVttAssetReference,
} from '../validation'
import {YOUTUBE_ID_PATTERN} from '../../shared/content-policy'

export const captionCreditFields = [
  defineField({name: 'caption', title: 'Caption', type: 'string', group: 'content'}),
  defineField({name: 'credit', title: 'Credit', type: 'string', group: 'content'}),
]

/**
 * The photo or film a section shows, chosen from this Project's own Photos &
 * films: the one place pictures are added. Weak, so a section can use a film
 * that is still a draft; publishing the Project publishes its films first.
 */
export function libraryMediaField(kind: 'image' | 'video') {
  return defineField({
    name: 'mediaItem',
    title: kind === 'image' ? 'Photo' : 'Film',
    type: 'reference',
    group: 'content',
    to: [{type: 'mediaItem'}],
    weak: true,
    options: {
      disableNew: true,
      filter: ({document}) => {
        const project = document?._type === 'work' ? String(document._id).replace(/^drafts\./u, '') : undefined
        return project
          ? {filter: 'kind == $kind && project._ref == $project', params: {kind, project}}
          : {filter: 'kind == $kind', params: {kind}}
      },
    },
    description: kind === 'image'
      ? 'Choose one of this Project’s photos. Add photos in the Photos & films tab.'
      : 'Choose one of this Project’s films. Add films in the Photos & films tab.',
    validation: (Rule) => kind === 'image' ? Rule.required() : Rule,
    hidden: kind === 'image'
      ? undefined
      : ({parent}) => Boolean(parent?.source || parent?.remoteSource || parent?.vimeoId || parent?.youtubeId || parent?.externalUrl),
  })
}

export const videoSourceFields = [
  libraryMediaField('video'),
  defineField({
    name: 'source',
    title: 'Video file',
    type: 'editorialFile',
    group: 'content',
    hidden: ({parent}) => Boolean(parent?.mediaItem) || !Boolean(parent?.source),
    validation: (Rule) => Rule.custom((value) =>
      value === undefined || isPlayableVideoAssetReference(value)
        ? true
        : 'Upload an MP4 or WebM video file.',
    ),
  }),
  defineField({
    name: 'remoteSource',
    title: 'Approved remote source URL',
    type: 'url',
    group: 'content',
    hidden: ({parent}) => Boolean(parent?.mediaItem) || !Boolean(parent?.remoteSource),
    readOnly: true,
    validation: (Rule) =>
      Rule.custom((value) =>
        value === undefined || isApprovedHostedMediaUrl(value)
          ? true
          : 'Use a direct HTTPS video file on the approved Sanity CDN.',
      ),
  }),
  defineField({
    name: 'vimeoId',
    title: 'Vimeo ID',
    type: 'string',
    group: 'content',
    hidden: true,
    readOnly: true,
    validation: (Rule) => Rule.regex(/^\d+$/u, {name: 'numeric Vimeo ID'}),
  }),
  defineField({
    name: 'youtubeId',
    title: 'YouTube ID',
    type: 'string',
    group: 'content',
    hidden: true,
    readOnly: true,
    validation: (Rule) => Rule.regex(YOUTUBE_ID_PATTERN, {name: '11-character YouTube ID'}),
  }),
  defineField({
    name: 'externalUrl',
    title: 'Vimeo or YouTube URL',
    type: 'url',
    group: 'content',
    hidden: ({parent}) => Boolean(parent?.mediaItem) || !Boolean(parent?.externalUrl),
    validation: (Rule) =>
      Rule.custom((value) =>
        value === undefined || isApprovedWatchUrl(value)
          ? true
          : 'Use an approved HTTPS Vimeo or YouTube watch URL.',
      ),
  }),
  defineField({name: 'poster', title: 'Poster', type: 'editorialImage', group: 'content', components: {input: videoPosterInput('externalUrl')}, description: 'The still shown before the film plays.', hidden: ({parent}) => Boolean(parent?.mediaItem)}),
  defineField({
    name: 'aspectRatio',
    title: 'Aspect ratio',
    type: 'string',
    group: 'content',
    initialValue: '16:9',
    validation: (Rule) => Rule.regex(/^\d+(?:\.\d+)?\s*[:/]\s*\d+(?:\.\d+)?$/u, {name: 'width:height ratio'}),
  }),
  defineField({name: 'durationSeconds', title: 'Published duration (seconds)', type: 'number', group: 'content', hidden: true, readOnly: true, validation: (Rule) => Rule.positive()}),
  defineField({
    name: 'captionsFile',
    title: 'WebVTT captions file',
    type: 'editorialFile',
    group: 'content',
    validation: (Rule) => Rule.custom((value) =>
      value === undefined || isWebVttAssetReference(value)
        ? true
        : 'Upload captions in WebVTT (.vtt) format.',
    ),
  }),
  defineField({name: 'transcript', title: 'Transcript', type: 'text', rows: 6, group: 'content'}),
  defineField({
    name: 'accessibleDescription',
    title: 'Accessible motion description',
    type: 'text',
    rows: 3,
    group: 'content',
    description: 'What happens on screen that the dialogue and captions do not say.',
  }),
  defineField({
    name: 'captionsLanguage',
    title: 'Caption language',
    type: 'string',
    group: 'content',
    initialValue: 'en',
    hidden: ({parent}) => !parent?.captionsFile,
    validation: (Rule) => Rule.regex(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/u, {name: 'BCP 47 language tag'}),
  }),
  defineField({
    name: 'captionsLabel',
    title: 'Caption track label',
    type: 'string',
    group: 'content',
    initialValue: 'English',
    hidden: ({parent}) => !parent?.captionsFile,
    validation: (Rule) => Rule.max(80),
  }),
  defineField({
    name: 'hasDialogue',
    // Not read by the website.
    hidden: true,
    title: 'Contains dialogue',
    type: 'boolean',
    group: 'content',
    initialValue: false,
    validation: (Rule) =>
      Rule.custom((value, context) => {
        const parent = context.parent as {captionsFile?: unknown; transcript?: unknown}
        return value !== true || parent?.captionsFile || parent?.transcript
          ? true
          : 'Dialogue-bearing films should include captions or a transcript.'
      }).warning(),
  }),
]
