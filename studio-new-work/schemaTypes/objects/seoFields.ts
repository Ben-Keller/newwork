import {SearchIcon} from '@sanity/icons/Search'
import {defineField, defineType} from 'sanity'
import {isRecord} from '../validation'

export const seoFields = defineType({
  name: 'seoFields',
  title: 'SEO',
  type: 'object',
  icon: SearchIcon,
  fields: [
    defineField({
      name: 'metaTitle',
      title: 'Search title',
      type: 'string',
      description: 'The title in search results and the browser tab. Up to 60 characters.',
      validation: (Rule) => Rule.max(60).warning('Keep the search title to 60 characters or fewer.'),
    }),
    defineField({
      name: 'metaDescription',
      title: 'Search description',
      type: 'text',
      rows: 3,
      description: 'The line under the title in search results. Up to 160 characters.',
      validation: (Rule) =>
        Rule.max(160).warning('Keep the search description to 160 characters or fewer.'),
    }),
    defineField({
      name: 'shareImage',
      title: 'Share image',
      type: 'editorialImage',
      description: 'Shown when the page is shared. It is cropped wide (1200×630), so keep the subject central.',
    }),
    defineField({
      name: 'shareImageAlt',
      title: 'Share image description',
      type: 'string',
      description: 'What the share image shows, for screen readers.',
      validation: (Rule) => Rule.max(160),
    }),
    defineField({
      name: 'noIndex',
      title: 'Exclude from search engines',
      type: 'boolean',
      initialValue: false,
    }),
  ],
  validation: (Rule) => Rule.custom((value) => {
    if (!isRecord(value) || !value.shareImage) return true
    return typeof value.shareImageAlt === 'string' && value.shareImageAlt.trim()
      ? true
      : 'Describe the social sharing image.'
  }),
})
