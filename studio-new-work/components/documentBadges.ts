import {WarningOutlineIcon} from '@sanity/icons/WarningOutline'
import type {DocumentBadgeComponent} from 'sanity'
import {projectPage} from '../schemaTypes/projectPage'
import {awaitingWebsite, useWebsiteRelease} from './websiteRelease'

type BadgeDocument = {
  _type?: string
  doNotPublishWithoutExplicitApproval?: boolean
}

/** Where the Project page stands, beside the Publish button. */
export const hiddenPageBadge: DocumentBadgeComponent = ({draft, published}) => {
  const document = (draft || published) as BadgeDocument | null
  if (document?._type !== 'work') return null
  switch (projectPage(document)) {
    case 'notYet':
      return {label: 'Page not launched', title: 'Its gallery tiles open a pop-up until the page is set to Live', color: 'primary'}
    case 'byLink':
      return {label: 'Hidden page', title: 'Works for anyone with the link; not listed on the website or in search', color: 'warning'}
    default:
      return null
  }
}

export const workflowBadge: DocumentBadgeComponent = ({draft, published}) => {
  const document = (draft || published) as BadgeDocument | null
  if (document?._type !== 'work') return null
  // Sanity shows Draft and Published itself; only an old block needs a badge.
  if (document.doNotPublishWithoutExplicitApproval === true) {
    return {label: 'Approval blocked', title: 'Explicit publication approval is still required', color: 'danger', icon: WarningOutlineIcon}
  }
  return null
}

/**
 * After Publish, until the website has rebuilt with this document: the site
 * updates every 15 minutes or so, and this says the change is on its way.
 */
export const websiteUpdateBadge: DocumentBadgeComponent = function WebsiteUpdateBadge({published}) {
  const {release} = useWebsiteRelease()
  if (!published || !awaitingWebsite(release, published._updatedAt)) return null
  return {label: 'Website updating…', title: 'Published. The website picks this up within about 15 minutes.', color: 'primary'}
}
