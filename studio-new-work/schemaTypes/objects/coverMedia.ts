import {defineField, defineType} from 'sanity'
import {
  documentIsVisible,
  hasAssetReference,
  isApprovedHostedMediaUrl,
  isNonEmptyString,
  isRecord,
  isPlayableVideoAssetReference,
} from '../validation'
import {hideResolvedReviewField} from '../clientGroups'


export const coverMedia = defineType({
  name: 'coverMedia',
  title: 'Cover media',
  type: 'object',
  fields: [
    defineField({
      name: 'poster',
      title: 'Cover picture',
      type: 'editorialImage',
      description: 'Use the crop button to set its focus.',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          const document = context.document as {visible?: boolean; featuredOnHome?: boolean}
          return document?.visible === true || document?.featuredOnHome === true
            ? hasAssetReference(value) || 'A public or featured Project requires a cover poster.'
            : true
        }),
    }),
    defineField({
      name: 'alt',
      title: 'Cover description',
      type: 'string',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          const parent = context.parent as {decorative?: boolean}
          if (!documentIsVisible(context) || parent?.decorative === true) return true
          return isNonEmptyString(value) ? true : 'Describe what the cover shows.'
        }),
    }),
    defineField({
      name: 'decorative',
      title: 'Decorative',
      type: 'boolean',
      initialValue: false,
      description: 'Only if the Project title already says everything the picture shows.',
    }),
    defineField({
      name: 'previewVideo',
      title: 'Hosted preview video',
      type: 'editorialFile',
      // Set up with the site: drives the logo intro letters and splash fallback.
      hidden: true,
      description: 'Optional silent loop, 3–8 seconds.',
      validation: (Rule) => [
        Rule.custom((value) =>
          value === undefined || isPlayableVideoAssetReference(value)
            ? true
            : 'Upload an MP4 or WebM preview file.',
        ),
        Rule.custom((value) => {
          if (!isRecord(value) || typeof value.sourceDurationSeconds !== 'number') return true
          return value.sourceDurationSeconds >= 3 && value.sourceDurationSeconds <= 8
            ? true
            : 'Preview derivatives should be 3–8 seconds.'
        }).warning(),
      ],
    }),
    defineField({
      name: 'previewVideoUrl',
      title: 'Approved preview CDN URL',
      type: 'url',
      hidden: true,
      readOnly: true,
      validation: (Rule) =>
        Rule.custom((value) =>
          value === undefined || isApprovedHostedMediaUrl(value)
            ? true
            : 'Use a direct HTTPS video file on the approved Sanity CDN.',
        ),
    }),
    defineField({name: 'previewPosterOverride', hidden: true, title: 'Preview poster override', type: 'editorialImage'}),
    defineField({
      name: 'mediaType',
      title: 'Media type',
      type: 'string',
      initialValue: 'still',
      // The opening image or film comes from the Project's Assets, so this
      // stored value no longer changes the website.
      hidden: true,
      options: {
        list: [
          {title: 'Still', value: 'still'},
          {title: 'Motion', value: 'motion'},
        ],
        layout: 'radio',
      },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'cardRatio',
      title: 'Shape',
      type: 'string',
      initialValue: 'portrait',
      // Kept for stored values; the website shows every card at 4:5.
      hidden: true,
      options: {
        list: [
          {title: 'Portrait — 4:5', value: 'portrait'},
          {title: 'Wide feature — 3:2', value: 'wideFeature'},
        ],
        layout: 'radio',
      },
    }),
    defineField({name: 'mobilePoster', hidden: true, title: 'Optional mobile poster', type: 'editorialImage', description: 'Not shown on the website at present; phones use the cover image.'}),
    defineField({name: 'focalPoint', title: 'Fixture focal point', type: 'focalPoint', hidden: true, readOnly: true}),
    defineField({
      name: 'previewIsPlaceholder',
      title: 'Preview is a placeholder',
      type: 'boolean',
      initialValue: false,
      hidden: hideResolvedReviewField,
      description: 'Replace this still-derived interaction test before approving the Project for the website.',
    }),
    defineField({name: 'prototypeOnly', title: 'Prototype only', type: 'boolean', initialValue: false, hidden: hideResolvedReviewField}),
    defineField({name: 'needsReview', title: 'Needs review', type: 'boolean', initialValue: false, hidden: hideResolvedReviewField}),
  ],
  validation: (Rule) =>
    Rule.custom((value) => {
      if (!isRecord(value)) return true
      if (value.previewVideo && value.previewVideoUrl) {
        return 'Choose either an uploaded preview or a remote preview URL, not both.'
      }
      return true
    }),
  preview: {
    select: {media: 'poster', mediaType: 'mediaType', ratio: 'cardRatio', placeholder: 'previewIsPlaceholder'},
    prepare: ({media, mediaType, ratio, placeholder}) => ({
      title: mediaType === 'motion' ? 'Motion cover' : 'Still cover',
      subtitle: `${ratio === 'wideFeature' ? '3:2 feature' : '4:5 portrait'}${placeholder ? ' · placeholder preview' : ''}`,
      media,
    }),
  },
})
