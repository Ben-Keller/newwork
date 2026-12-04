import {defineField, defineType} from 'sanity'

export const focalPoint = defineType({
  name: 'focalPoint',
  title: 'Fixture focal point',
  type: 'object',
  description: 'Normalized fallback mirrored into the Sanity image hotspot by the seed importer.',
  fields: [
    defineField({
      name: 'x',
      title: 'Horizontal position',
      type: 'number',
      validation: (Rule) => Rule.min(0).max(1),
    }),
    defineField({
      name: 'y',
      title: 'Vertical position',
      type: 'number',
      validation: (Rule) => Rule.min(0).max(1),
    }),
    defineField({
      name: 'needsReview',
      title: 'Crop needs review',
      type: 'boolean',
      initialValue: false,
    }),
  ],
  preview: {
    select: {x: 'x', y: 'y', needsReview: 'needsReview'},
    prepare: ({x, y, needsReview}) => ({
      title: `x ${Number(x ?? 0.5).toFixed(2)}, y ${Number(y ?? 0.5).toFixed(2)}`,
      subtitle: needsReview ? 'Needs crop review' : 'Reviewed',
    }),
  },
})

