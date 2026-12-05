import {defineField} from 'sanity'

export const captionCreditFields = [
  defineField({name: 'caption', title: 'Caption', type: 'string'}),
  defineField({name: 'credit', title: 'Credit', type: 'string'}),
]

const LIBRARY = {
  image: {title: 'Photo', filter: 'kind == "image"', description: 'Choose one of this Project’s photos. Add photos in the Photos & films tab.'},
  film: {title: 'Film', filter: 'kind == "video"', description: 'Choose one of this Project’s films. Add films in the Photos & films tab.'},
  loop: {title: 'Loop', filter: 'kind == "video" && defined(videoFile)', description: 'Choose one of this Project’s uploaded short loops. Add them in the Photos & films tab.'},
} as const

/**
 * The photo or film a section shows, chosen from this Project's own Photos &
 * films: the one place pictures and films are added. Weak, so a section can
 * use a film that is still a draft; publishing the Project publishes its
 * films first.
 */
export function libraryMediaField(kind: keyof typeof LIBRARY) {
  const {title, filter, description} = LIBRARY[kind]
  return defineField({
    name: 'mediaItem',
    title,
    type: 'reference',
    to: [{type: 'mediaItem'}],
    weak: true,
    options: {
      disableNew: true,
      filter: ({document}) => {
        const project = document?._type === 'work' ? String(document._id).replace(/^drafts\./u, '') : undefined
        return project
          ? {filter: `${filter} && project._ref == $project`, params: {project}}
          : {filter}
      },
    },
    description,
    validation: (Rule) => Rule.required(),
  })
}
