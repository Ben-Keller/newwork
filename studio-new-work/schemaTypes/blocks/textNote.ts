import {DocumentTextIcon} from '@sanity/icons/DocumentText'
import {defineField, defineType} from 'sanity'
import {captionCreditFields} from './blockFields'

export const textNote = defineType({
  name: 'textNote',
  title: 'Text',
  type: 'object',
  icon: DocumentTextIcon,
  fields: [
    defineField({name: 'body', title: 'Text', type: 'portableText', validation: (Rule) => Rule.required().min(1)}),
    defineField({
      name: 'maxWidth',
      title: 'Maximum width',
      type: 'string',
      initialValue: 'medium',
      options: {list: [
        {title: 'Narrow', value: 'narrow'},
        {title: 'Medium', value: 'medium'},
        {title: 'Wide', value: 'wide'},
      ]},
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'alignment',
      title: 'Alignment',
      type: 'string',
      initialValue: 'left',
      options: {list: [
        {title: 'Left', value: 'left'},
        {title: 'Center', value: 'center'},
      ], layout: 'radio'},
      validation: (Rule) => Rule.required(),
    }),
    ...captionCreditFields,
  ],
  preview: {select: {body: 'body'}, prepare: ({body}) => ({title: body?.[0]?.children?.[0]?.text || 'Text'})},
})
