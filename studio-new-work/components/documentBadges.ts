import {WarningOutlineIcon} from '@sanity/icons/WarningOutline'
import type {DocumentBadgeComponent} from 'sanity'
import {projectPage} from '../schemaTypes/projectPage'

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
      return {label: 'Page not launched', title: 'Gallery cards open a pop-up until the page is set to Live', color: 'primary'}
    case 'byLink':
      return {label: 'Page by link only', title: 'Shared by link only; not listed on the website', color: 'warning'}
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
