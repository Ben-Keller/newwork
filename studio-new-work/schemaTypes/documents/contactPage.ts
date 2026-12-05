import {EnvelopeIcon} from '@sanity/icons/Envelope'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {hiddenAllFieldsGroup} from '../clientGroups'
import {collectBlockingSafetyFlags, isRecord} from '../validation'
import {safeFormspreeEndpoint} from '../../shared/content-policy'

export const contactPage = defineType({
  name: 'contactPage',
  title: 'Contact page',
  type: 'document',
  icon: EnvelopeIcon,
  groups: [
    {name: 'content', title: 'Contact details', default: true},
    {name: 'enquiries', title: 'Enquiry form'},
    {name: 'seo', title: 'Search & sharing'},
    hiddenAllFieldsGroup,
  ],
  fields: [
    defineField({name: 'confirmationMessage', title: 'Enquiry confirmation message', type: 'text', rows: 3, group: 'enquiries', description: 'Shown after an enquiry is sent. Leave empty for the standard thank-you.', validation: Rule => Rule.max(400)}),
    defineField({name: 'oliverRevision', title: 'Revision migration', type: 'string', hidden: true, readOnly: true}),
    defineField({name: 'heading', title: 'Page heading', type: 'string', group: 'content', initialValue: 'Contact Us', validation: (Rule) => Rule.required().max(80)}),
    defineField({name: 'introduction', title: 'Introduction', type: 'portableText', group: 'content'}),
    defineField({
      name: 'email',
      title: 'Contact email',
      type: 'string',
      group: 'content',
      description: 'The public inbox the Contact page links to.',
      validation: (Rule) => [Rule.required().email(), Rule.custom((value) => value?.endsWith('@lorem.ipsum') ? 'Replace this placeholder when your public inbox is ready.' : true).warning()],
    }),
    defineField({name: 'location', hidden: true, title: 'Location or public address', type: 'text', rows: 3, group: 'content', description: 'Not shown on the Contact page at present. Kept for later use.', validation: (Rule) => Rule.max(240)}),
    defineField({
      name: 'formspreeEndpoint',
      title: 'Formspree form endpoint',
      type: 'url',
      // Set once when the enquiry form was connected; shown again only if it is cleared.
      hidden: ({value}) => Boolean(value),
      group: 'enquiries',
      description: 'The https://formspree.io/f/… address from Formspree → Website enquiries → Integration. Leave empty to show the email only. Never paste a password or key here.',
      validation: (Rule) => Rule.custom((value) => !value || safeFormspreeEndpoint(value)
        ? true
        : 'Use the exact https://formspree.io/f/… endpoint, without a query string or extra path.'),
    }),
    defineField({
      name: 'socialLinks',
      title: 'Social links',
      description: 'Not shown on the page; they help search engines link New Work to its accounts. Real profiles only.',
      type: 'array',
      group: 'content',
      of: [defineArrayMember({type: 'socialLink'})],
      validation: (Rule) => Rule.unique(),
    }),
    defineField({name: 'seo', title: 'Contact-page SEO', type: 'seoFields', group: 'seo'}),
  ],
  initialValue: {heading: 'Contact Us'},
  validation: (Rule) => Rule.custom((value) => {
    if (!isRecord(value)) return true
    const blockers = collectBlockingSafetyFlags(value.seo)
    return blockers.length
      ? `Clear Contact-page publication flags: ${blockers.join(', ')}.`
      : true
  }),
  preview: {prepare: () => ({title: 'Contact page', subtitle: 'Email, enquiry form and social links'})},
})
