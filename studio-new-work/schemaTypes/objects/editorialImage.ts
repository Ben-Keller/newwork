import {defineType} from 'sanity'

export const editorialImage = defineType({
  name: 'editorialImage',
  title: 'Image',
  type: 'image',
  options: {hotspot: true},
})
