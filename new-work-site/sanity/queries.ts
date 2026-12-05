/**
 * Public GROQ stays with the Astro frontend while the schema source of truth
 * lives in the sibling studio-new-work project. These projections intentionally
 * omit source URLs, rights notes, checksums, and internal review flags.
 */

import {defineQuery} from 'groq';

/** A published photo, film or file that is complete enough to show. */
export const PUBLIC_MEDIA_FILTER = `
  !(_id in path("drafts.**")) &&
  defined(slug.current) && length(slug.current) > 0 &&
  (kind == "file" || decorative == true || length(coalesce(alt, "")) > 0) &&
  select(
    kind == "image" => defined(image.asset),
    kind == "video" => defined(poster.asset) && (defined(videoFile.asset) || defined(videoUrl)),
    kind == "file" => defined(file.asset),
    false
  )
`;

/** A public media item that belongs to a Project. */
export const PUBLIC_ASSET_FILTER = `
  defined(project) &&
  ${PUBLIC_MEDIA_FILTER}
`;

export const PUBLIC_PROJECT_FILTER = `
  !(_id in path("drafts.**")) &&
  // Publishing a Project puts it on the website.
  defined(cover.poster.asset) &&
  (length(coalesce(cover.alt, "")) > 0 || cover.decorative == true) &&
  count(*[_type == "mediaItem" && project._ref == ^._id]) > 0 &&
  count(*[_type == "mediaItem" && project._ref == ^._id]) ==
    count(*[_type == "mediaItem" && project._ref == ^._id && ${PUBLIC_ASSET_FILTER}]) &&
  count(contentBlocks[_type in ["heroImage", "heroVideo", "fullBleedImage", "containedImage", "imagePair", "imageGrid", "video", "shortLoop"]]) > 0 &&
  count(contentBlocks[_type in ["heroImage", "fullBleedImage", "containedImage"] && !defined(mediaItem->image.asset)]) == 0 &&
  count(contentBlocks[_type == "imagePair" && (!defined(left.mediaItem->image.asset) || !defined(right.mediaItem->image.asset))]) == 0 &&
  count(contentBlocks[_type == "imageGrid" && count(images[!defined(mediaItem->image.asset)]) > 0]) == 0 &&
  count(contentBlocks[_type in ["heroVideo", "video"] && !defined(poster.asset) && !defined(mediaItem->poster.asset)]) == 0 &&
  count(contentBlocks[_type == "shortLoop" && !defined(poster.asset)]) == 0 &&
  count(contentBlocks[_type in ["heroVideo", "video"] && !defined(mediaItem) &&
    !defined(source.asset) && !defined(remoteSource) && !defined(vimeoId) && !defined(youtubeId) && !defined(externalUrl)
  ]) == 0 &&
  count(contentBlocks[_type == "shortLoop" && length(coalesce(alt, "")) == 0 && decorative != true]) == 0
`

const IMAGE_PROJECTION = `{
  _type,
  asset->{_id, url, mimeType, "width": metadata.dimensions.width, "height": metadata.dimensions.height, "aspectRatio": metadata.dimensions.aspectRatio, "lqip": metadata.lqip},
  crop,
  hotspot
}`

const FILE_PROJECTION = `{
  _type,
  asset->{_id, url, mimeType, size, originalFilename}
}`

const LIBRARY_PHOTO_PROJECTION = `mediaItem->{_id, kind, image${IMAGE_PROJECTION}, alt, decorative, caption, credit}`

const IMAGE_ITEM_PROJECTION = `{
  _key,
  ${LIBRARY_PHOTO_PROJECTION},
  caption,
  credit
}`

const COVER_PROJECTION = `{
  poster${IMAGE_PROJECTION},
  alt,
  decorative,
  previewVideo${FILE_PROJECTION},
  previewVideoUrl,
  previewPosterOverride${IMAGE_PROJECTION},
  mediaType,
  cardRatio,
  mobilePoster${IMAGE_PROJECTION},
  focalPoint{x, y}
}`

const SEO_PROJECTION = `{
  metaTitle,
  metaDescription,
  shareImage${IMAGE_PROJECTION},
  shareImageAlt,
  noIndex
}`

const PUBLIC_BLOCK_PROJECTION = `{
  _key,
  _type,
  _type == "heroImage" => {${LIBRARY_PHOTO_PROJECTION}, displayWidth, caption, credit},
  _type == "heroVideo" => {mediaItem->{_id, kind, poster${IMAGE_PROJECTION}, "source": videoFile${FILE_PROJECTION}, videoUrl, alt, decorative, caption, credit}, source${FILE_PROJECTION}, remoteSource, vimeoId, youtubeId, externalUrl, poster${IMAGE_PROJECTION}, aspectRatio, durationSeconds, captionsFile${FILE_PROJECTION}, captionsLanguage, captionsLabel, transcript, accessibleDescription, hasDialogue, caption, credit},
  _type == "fullBleedImage" => {${LIBRARY_PHOTO_PROJECTION}, caption, credit},
  _type == "containedImage" => {${LIBRARY_PHOTO_PROJECTION}, width, alignment, caption, credit},
  _type == "imagePair" => {left${IMAGE_ITEM_PROJECTION}, right${IMAGE_ITEM_PROJECTION}, ratioHandling, sharedCaption, caption, credit},
  _type == "imageGrid" => {images[]${IMAGE_ITEM_PROJECTION}, desktopColumns, mobileLayout, caption, credit},
  _type == "video" => {mediaItem->{_id, kind, poster${IMAGE_PROJECTION}, "source": videoFile${FILE_PROJECTION}, videoUrl, alt, decorative, caption, credit}, source${FILE_PROJECTION}, remoteSource, vimeoId, youtubeId, externalUrl, poster${IMAGE_PROJECTION}, aspectRatio, durationSeconds, captionsFile${FILE_PROJECTION}, captionsLanguage, captionsLabel, transcript, accessibleDescription, hasDialogue, autoplay, caption, credit},
  _type == "shortLoop" => {source${FILE_PROJECTION}, remoteSource, poster${IMAGE_PROJECTION}, alt, decorative, autoplayPolicy, startMuted, loop, caption, credit},
  _type == "textNote" => {body, maxWidth, alignment, caption, credit},
  _type == "caption" => {text, credit, association}
}`

const WORK_ASSET_PROJECTION = `{
  _id,
  title,
  "slug": slug.current,
  kind,
  image${IMAGE_PROJECTION},
  poster${IMAGE_PROJECTION},
  "source": videoFile${FILE_PROJECTION},
  videoUrl,
  file${FILE_PROJECTION},
  alt,
  decorative,
  caption,
  credit,
  clientLabel,
  projectOrder
}`

const PROJECT_ASSETS_PROJECTION = `"assets": *[
  _type == "mediaItem" &&
  project._ref == ^._id &&
  ${PUBLIC_ASSET_FILTER}
] | order(projectOrder asc, _createdAt asc) ${WORK_ASSET_PROJECTION}`

const REEL_PROJECTION = `{
  vimeoUrl,
  visible,
  enabled,
  poster${IMAGE_PROJECTION},
  desktopSource${FILE_PROJECTION},
  desktopSourceUrl,
  mobileSource${FILE_PROJECTION},
  mobileSourceUrl,
  caption,
  credits[]{_key, label, value, richValue, url},
  ctaLabel,
  ctaUrl,
  startMuted,
  aspectRatio
}`

/** Photos and films given a hidden page of their own: shared by link only. */
const HIDDEN_ASSETS_PROJECTION = `"hiddenAssets": *[
  _type == "mediaItem" &&
  hiddenPage == true &&
  brandFile != true &&
  kind in ["image", "video"] &&
  ${PUBLIC_MEDIA_FILTER}
]{
  "asset": ${WORK_ASSET_PROJECTION},
  "projectTitle": project->title,
  "projectClient": project->client
}`

const WORK_PAGE_PROJECTION = `{
  galleryCount,
  showBts,
  btsCount,
  btsUseFallback,
  btsShowCaptions,
  btsShowNumbers,
  btsArtworkMode,
  btsArtworks[]{_key, hidden, original, afterPhoto, size, tilt, image${IMAGE_PROJECTION}},
  introName,
  splash{video${FILE_PROJECTION}, poster${IMAGE_PROJECTION}},
  tickerWords,
  tickerCities,
  btsHeading,
  btsSubtitle,
  behindTheScenes[]{_key, btsCaption, "workId": asset->project->_id, "assetId": asset->_id, cardSize, treatment, "looseAsset": *[_type == "mediaItem" && _id == ^.asset._ref && !defined(project) && brandFile != true && ${PUBLIC_MEDIA_FILTER}][0]${WORK_ASSET_PROJECTION}},
  manifesto,
  gallery[]{_key, "workId": asset->project->_id, "assetId": asset->_id, cardSize, treatment, "looseAsset": *[_type == "mediaItem" && _id == ^.asset._ref && !defined(project) && brandFile != true && ${PUBLIC_MEDIA_FILTER}][0]${WORK_ASSET_PROJECTION}},
  reel${REEL_PROJECTION},
  seo${SEO_PROJECTION}
}`

const ABOUT_PAGE_PROJECTION = `{
  openingLabel,
  openingHeadline,
  openingNote,
  windingHeadline,
  orbitHeadline,
  indexHeadline,
  chaptersHeadline,
  apertureHeadline,
  fallbackLabel,
  fallbackHeadline,
  fallbackDescription,
  closingLabel,
  closingHeadline,
  ctaLabel,
  ctaDestination,
  seo${SEO_PROJECTION}
}`

const CONTACT_PAGE_PROJECTION = `{
  heading,
  introduction,
  email,
  formspreeEndpoint,
  confirmationMessage,
  location,
  socialLinks[]{_key, label, url},
  seo${SEO_PROJECTION}
}`

const FOOTER_PROJECTION = `{
  clientLogos[]{_key, name, "projectId": project._ref, url, artwork{format, width, height, image${IMAGE_PROJECTION}, file${FILE_PROJECTION}}},
  calloutText,
  tickerWords,
  featuredHeading,
  strapline[]{_key, text, emphasis},
  peopleHeading,
  exploreHeading,
  connectHeading,
  exploreLinks[]{_key, label, destination, url},
  contactLabel,
  copyrightLine,
  showYear
}`

/**
 * This query is intentionally small and operational. It lets CI verify that
 * the published dataset matches the current Studio model before Astro starts
 * an expensive production build. It returns no private rights evidence or
 * provenance fields.
 */
export const SANITY_RELEASE_AUDIT_QUERY = defineQuery(/* groq */ `{
  "singletonCounts": {
    "siteSettings": count(*[_id == "siteSettings"]),
    "workPage": count(*[_id == "workPage"]),
    "aboutPage": count(*[_id == "aboutPage"]),
    "contactPage": count(*[_id == "contactPage"]),
    "footerSettings": count(*[_id == "footerSettings"])
  },
  "aboutPage": *[_id == "aboutPage"][0]${ABOUT_PAGE_PROJECTION},
  "workPage": *[_id == "workPage"][0]{
    gallery[]{
      _key,
      "assetId": asset->_id,
      "assetType": asset->_type,
      "assetKind": asset->kind,
      "assetSlug": asset->slug.current,
      "workId": asset->project->_id,
      "workSlug": asset->project->slug.current,
      "workType": asset->project->_type,
      "looseAssetPublic": count(*[_type == "mediaItem" && _id == ^.asset._ref && !defined(project) && brandFile != true && ${PUBLIC_MEDIA_FILTER}]) > 0
    }
  },
  "workDocuments": *[_type == "work" && !(_id in path("drafts.**"))]{
    _id,
    title,
    legacyId,
    "slug": slug.current,
    template,
    "assets": *[_type == "mediaItem" && project._ref == ^._id]{
      _id,
      title,
      "slug": slug.current,
      kind,
      "hasMedia": select(
        kind == "image" => defined(image.asset),
        kind == "video" => defined(poster.asset) && (defined(videoFile.asset) || defined(videoUrl)),
        kind == "file" => defined(file.asset),
        false
      ),
      "hasAccessibilityText": kind == "file" || decorative == true || length(coalesce(alt, "")) > 0
    }
  },
  "publicWorkIds": *[_type == "work" && ${PUBLIC_PROJECT_FILTER}]._id
}`)

const SITE_SETTINGS_PROJECTION = `{
  siteName,
  navigation[]{_key, label, destination, visible},
  wordmark{format, width, height, image${IMAGE_PROJECTION}, file${FILE_PROJECTION}},
  compactMark{format, width, height, image${IMAGE_PROJECTION}, file${FILE_PROJECTION}},
  stackedWordmark{format, width, height, image${IMAGE_PROJECTION}, file${FILE_PROJECTION}},
  headerDescriptor,
  defaultSeo${SEO_PROJECTION},
  "workPage": *[_id == "workPage"][0]${WORK_PAGE_PROJECTION},
  "aboutPage": *[_id == "aboutPage"][0]${ABOUT_PAGE_PROJECTION},
  "contactPage": *[_id == "contactPage"][0]${CONTACT_PAGE_PROJECTION},
  "footer": *[_id == "footerSettings"][0]${FOOTER_PROJECTION},
  ${HIDDEN_ASSETS_PROJECTION}
}`

const PREVIEW_SITE_SETTINGS_PROJECTION = `{
  siteName,
  navigation[]{_key, label, destination, visible},
  wordmark{format, width, height, image${IMAGE_PROJECTION}, file${FILE_PROJECTION}},
  compactMark{format, width, height, image${IMAGE_PROJECTION}, file${FILE_PROJECTION}},
  stackedWordmark{format, width, height, image${IMAGE_PROJECTION}, file${FILE_PROJECTION}},
  headerDescriptor,
  defaultSeo${SEO_PROJECTION},
  "workPage": *[_id == "workPage"][0]${WORK_PAGE_PROJECTION},
  "aboutPage": *[_id == "aboutPage"][0]${ABOUT_PAGE_PROJECTION},
  "contactPage": *[_id == "contactPage"][0]${CONTACT_PAGE_PROJECTION},
  "footer": *[_id == "footerSettings"][0]${FOOTER_PROJECTION},
  ${HIDDEN_ASSETS_PROJECTION}
}`

export const SITE_SETTINGS_QUERY = defineQuery(/* groq */ `*[_id == "siteSettings" &&
  length(coalesce(defaultSeo.metaTitle, "")) > 0 &&
  length(coalesce(defaultSeo.metaDescription, "")) > 0 &&
  defined(defaultSeo.shareImage.asset) &&
  length(coalesce(defaultSeo.shareImageAlt, "")) > 0
][0]${SITE_SETTINGS_PROJECTION}`)

export const PREVIEW_SITE_SETTINGS_QUERY = defineQuery(/* groq */ `*[_id == "siteSettings"][0]${PREVIEW_SITE_SETTINGS_PROJECTION}`)

const PROJECT_DETAIL_PROJECTION = `{
  _id,
  _type,
  title,
  "slug": slug.current,
  owner,
  client,
  year,
  types,
  "template": coalesce(template, select(layoutVariant == "photoEssay" => "photo", layoutVariant in ["campaign", "experimental"] => "featured", "video")),
  ${PROJECT_ASSETS_PROJECTION},
  role,
  contributors[]{_key, name, role},
  shortDescription,
  cover${COVER_PROJECTION},
  contentBlocks[]${PUBLIC_BLOCK_PROJECTION},
  credits[]{_key, label, value, richValue, url},
  whatWeDid,
  pageStatus,
  projectTheme,
  accentColor,
  titleTreatment,
  heroTreatment,
  layoutVariant,
  motionIntensity,
  seo${SEO_PROJECTION}
}`

export const ALL_PUBLIC_PROJECT_DETAILS_QUERY = defineQuery(/* groq */ `*[_type == "work" && ${PUBLIC_PROJECT_FILTER}]
  | order(title asc) ${PROJECT_DETAIL_PROJECTION}`)

export const PREVIEW_PROJECT_DETAILS_QUERY = defineQuery(/* groq */ `*[_type == "work"]
  | order(title asc) ${PROJECT_DETAIL_PROJECTION}`)
