import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'
import {documentIsVisible, isNonEmptyString} from '../validation'
import {hiddenUnlessSet, hiddenWithLibraryPhoto, libraryMediaField} from '../blocks/blockFields'
import {hiddenAllFieldsGroup, hideResolvedReviewField, reviewRequiredGroup} from '../clientGroups'

export const imageItem = defineType({
  name: 'imageItem',
  title: 'Image',
  type: 'object',
  icon: ImageIcon,
  groups: [
    {name: 'content', title: 'Content', default: true},
    reviewRequiredGroup,
    hiddenAllFieldsGroup,
  ],
  fields: [
    libraryMediaField('image'),
    defineField({
      name: 'image',
      title: 'Image',
      type: 'editorialImage',
      group: 'content',
      hidden: hiddenUnlessSet,
      validation: (Rule) => Rule.custom((value, context) =>
        value || (context.parent as {mediaItem?: unknown})?.mediaItem
          ? true
          : 'Choose one of this Project’s photos.'),
    }),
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
    defineField({
      name: 'decorative',
      title: 'Decorative duplicate',
      type: 'boolean',
      group: 'content',
      description: 'Use only when nearby text already identifies the same subject.',
      initialValue: false,
      hidden: hideResolvedReviewField,
    }),
    defineField({name: 'caption', title: 'Caption', type: 'string', group: 'content'}),
    defineField({name: 'credit', title: 'Credit', type: 'string', group: 'content'}),
    defineField({
      name: 'altNeedsReview',
      title: 'Alt text needs review',
      type: 'boolean',
      group: 'internal',
      initialValue: false,
      validation: (Rule) =>
        Rule.custom((value) =>
          value === true ? 'Add a description, or mark the picture decorative.' : true,
        ).warning(),
    }),
    defineField({name: 'prototypeOnly', title: 'Prototype only', type: 'boolean', group: 'internal', initialValue: false, hidden: hideResolvedReviewField}),
    defineField({name: 'needsReview', title: 'Needs review', type: 'boolean', group: 'internal', initialValue: false, hidden: hideResolvedReviewField}),
    defineField({
      name: 'doNotPublishWithoutExplicitApproval',
      title: 'Do not publish without explicit approval',
      type: 'boolean',
      group: 'internal',
      initialValue: false,
      hidden: hideResolvedReviewField,
    }),
  ],
  preview: {
    select: {media: 'image', title: 'caption', alt: 'alt', needsReview: 'altNeedsReview'},
    prepare: ({media, title, alt, needsReview}) => ({
      media,
      title: title || alt || 'Untitled image',
      subtitle: needsReview ? 'Alt text needs review' : undefined,
    }),
  },
})
