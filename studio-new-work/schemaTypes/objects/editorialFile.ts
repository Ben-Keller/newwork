import {defineType} from 'sanity'

export const editorialFile = defineType({
  name: 'editorialFile',
  title: 'File',
  type: 'file',
  options: {
    accept: 'video/*,audio/*,image/svg+xml,image/png,.svg,.png,.vtt,.srt',
  },
})
