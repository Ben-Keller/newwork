import {btsArtwork} from './objects/btsArtwork'
import {caption} from './blocks/caption'
import {containedImage} from './blocks/containedImage'
import {fullBleedImage} from './blocks/fullBleedImage'
import {heroImage} from './blocks/heroImage'
import {heroVideo} from './blocks/heroVideo'
import {imageGrid} from './blocks/imageGrid'
import {imagePair} from './blocks/imagePair'
import {shortLoop} from './blocks/shortLoop'
import {textNote} from './blocks/textNote'
import {video} from './blocks/video'
import {note} from './documents/note'
import {aboutPage} from './documents/aboutPage'
import {contactPage} from './documents/contactPage'
import {footerSettings} from './documents/footerSettings'
import {mediaItem} from './documents/mediaItem'
import {work} from './documents/project'
import {siteSettings} from './documents/siteSettings'
import {workPage} from './documents/workPage'
import {brandAsset} from './objects/brandAsset'
import {contributor} from './objects/contributor'
import {coverMedia} from './objects/coverMedia'
import {credit} from './objects/credit'
import {editorialFile} from './objects/editorialFile'
import {editorialImage} from './objects/editorialImage'
import {focalPoint} from './objects/focalPoint'
import {imageItem} from './objects/imageItem'
import {mediaAsset} from './objects/mediaAsset'
import {portableText} from './objects/portableText'
import {reelSettings} from './objects/reelSettings'
import {splashSettings} from './objects/splashSettings'
import {seoFields} from './objects/seoFields'
import {socialLink} from './objects/socialLink'
import {footerLine} from './objects/footerLine'
import {footerLink} from './objects/footerLink'
import {navigationItem} from './objects/navigationItem'
import {workPlacement} from './objects/projectPlacement'

const types = [
  siteSettings,
  workPage,
  aboutPage,
  contactPage,
  footerSettings,
  work,
  mediaItem,
  note,
  portableText,
  brandAsset,
  editorialImage,
  editorialFile,
  focalPoint,
  socialLink,
  navigationItem,
  footerLine,
  footerLink,
  workPlacement,
  contributor,
  credit,
  seoFields,
  reelSettings,
  splashSettings,
  btsArtwork,
  coverMedia,
  mediaAsset,
  imageItem,
  heroImage,
  heroVideo,
  fullBleedImage,
  containedImage,
  imagePair,
  imageGrid,
  video,
  shortLoop,
  textNote,
  caption,
]

type Definition = {type?: string; options?: Record<string, unknown>; fields?: Definition[]; of?: Definition[]}

/**
 * Lists never fold into "Show all N items": the client should always see
 * every logo, link and section they are arranging.
 */
function neverCollapse<T>(definition: T): T {
  const node = definition as Definition
  if (node.type === 'array' && node.options?.collapseItemsAfter === undefined) {
    node.options = {...node.options, collapseItemsAfter: false}
  }
  node.fields?.forEach(neverCollapse)
  node.of?.forEach(neverCollapse)
  return definition
}

export const schemaTypes = types.map(neverCollapse)
