import type {
  CaptionBlock,
  ContentBlockView,
  HeroTreatment,
  HeroImageBlock,
  MotionIntensity,
  ProjectLayoutVariant,
  ProjectTheme,
  ProjectView,
  ShortLoopBlock,
  TitleTreatment,
} from './types';

const projectThemes = new Set<ProjectTheme>(['light', 'warm', 'dark', 'accent']);
const titleTreatments = new Set<TitleTreatment>(['standard', 'stacked', 'oversized', 'split']);
const heroTreatments = new Set<HeroTreatment>(['contained', 'fullViewport', 'split', 'masked']);
const motionIntensities = new Set<MotionIntensity>(['low', 'medium', 'high']);
const projectMediaTypes = new Set<ContentBlockView['_type']>([
  'heroImage',
  'heroVideo',
  'fullBleedImage',
  'containedImage',
  'imagePair',
  'imageGrid',
  'video',
  'shortLoop',
]);

export type ProjectMediaBlock = Exclude<ContentBlockView, CaptionBlock | Extract<ContentBlockView, { _type: 'textNote' }>>;

export interface ProjectContentSplit {
  heroBlock: ProjectMediaBlock;
  heroCaptions: CaptionBlock[];
  bodyBlocks: ContentBlockView[];
}

export interface ProjectPresentation {
  layoutVariant: ProjectLayoutVariant;
  projectTheme: ProjectTheme;
  accentColor?: string;
  titleTreatment: TitleTreatment;
  heroTreatment: HeroTreatment;
  motionIntensity: MotionIntensity;
}

const isRecord = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' && value !== null && !Array.isArray(value)
);

const hasText = (value: unknown): value is string => (
  typeof value === 'string' && value.trim().length > 0
);

const isImage = (value: unknown) => {
  if (!isRecord(value)) return false;
  return hasText(value.src)
    && typeof value.width === 'number'
    && value.width > 0
    && typeof value.height === 'number'
    && value.height > 0;
};

const isVideo = (value: unknown) => {
  if (!isRecord(value)) return false;
  const hasProvider = hasText(value.provider) && hasText(value.providerId);
  return hasText(value.src)
    || hasText(value.externalUrl)
    || isImage(value.poster)
    || hasProvider;
};

export const isRenderableProjectBlock = (value: unknown): value is ContentBlockView => {
  if (!isRecord(value) || !hasText(value._key) || !hasText(value._type)) return false;

  switch (value._type) {
    case 'heroImage':
    case 'fullBleedImage':
    case 'containedImage':
      return isImage(value.image);
    case 'heroVideo':
    case 'video':
    case 'shortLoop':
      return isVideo(value.video);
    case 'imagePair':
      return Array.isArray(value.images)
        && value.images.length >= 2
        && value.images.every(isImage);
    case 'imageGrid':
      return Array.isArray(value.images)
        && value.images.length > 0
        && value.images.every(isImage);
    case 'textNote':
      return hasText(value.text)
        || (Array.isArray(value.richText) && value.richText.length > 0);
    case 'caption':
      return hasText(value.text);
    default:
      return false;
  }
};

export const renderableProjectBlocks = (blocks: unknown): ContentBlockView[] => (
  Array.isArray(blocks) ? blocks.filter(isRenderableProjectBlock) : []
);

export const isProjectMediaBlock = (block: ContentBlockView): block is ProjectMediaBlock => (
  projectMediaTypes.has(block._type)
);

const isSingleImageBlock = (
  block: ContentBlockView,
): block is Extract<ContentBlockView, { _type: 'heroImage' | 'fullBleedImage' | 'containedImage' }> => (
  block._type === 'heroImage' || block._type === 'fullBleedImage' || block._type === 'containedImage'
);

/** An embedded Vimeo or YouTube film: never a duplicate of an uploaded loop or poster. */
const hasEmbed = (video?: { provider?: string; providerId?: string }): boolean => Boolean(video?.provider && video.providerId);

const isVideoBlock = (
  block: ContentBlockView,
): block is Extract<ContentBlockView, { _type: 'heroVideo' | 'video' | 'shortLoop' }> => (
  block._type === 'heroVideo' || block._type === 'video' || block._type === 'shortLoop'
);

const makeCoverHero = (project: ProjectView): ProjectMediaBlock => {
  // Photo pages always lead with a still; Video pages lead with the film.
  if (project.template === 'video' && project.cover.mediaType === 'motion' && project.cover.previewVideo) {
    return {
      _key: `${project.slug}-cover-hero`,
      _type: 'shortLoop',
      autoplayPolicy: 'inViewMuted',
      video: {
        src: project.cover.previewVideo,
        poster: project.cover.poster,
        width: project.cover.poster.width,
        height: project.cover.poster.height,
        aspectRatio: `${project.cover.poster.width} / ${project.cover.poster.height}`,
        accessibleDescription: `${project.title} project preview`,
        prototypeOnly: project.cover.previewIsPlaceholder,
      },
    } satisfies ShortLoopBlock;
  }

  return {
    _key: `${project.slug}-cover-hero`,
    _type: 'heroImage',
    image: project.cover.poster,
    displayWidth: 'contained',
  } satisfies HeroImageBlock;
};

const isCoverEquivalentBlock = (project: ProjectView, block: ContentBlockView): boolean => {
  if (isSingleImageBlock(block)) return block.image.src === project.cover.poster.src;
  if (!isVideoBlock(block)) return false;

  const hasDistinctPlayback = Boolean(
    block.video.provider
    || block.video.providerId
    || block.video.externalUrl
    || (block.video.src && block.video.src !== project.cover.previewVideo),
  );
  if (hasDistinctPlayback) return false;

  return Boolean(
    (project.cover.previewVideo && block.video.src === project.cover.previewVideo)
    || (block.video.poster?.src && block.video.poster.src === project.cover.poster.src),
  );
};

const captionTargetIndex = (blocks: ContentBlockView[], captionIndex: number): number | undefined => {
  const caption = blocks[captionIndex];
  if (!caption || caption._type !== 'caption') return undefined;
  const direction = caption.association === 'next' ? 1 : -1;
  let candidate = captionIndex + direction;
  while (candidate >= 0 && candidate < blocks.length && !isProjectMediaBlock(blocks[candidate]!)) {
    candidate += direction;
  }
  return candidate >= 0 && candidate < blocks.length ? candidate : undefined;
};

/**
 * The homepage cover is the project-page hero. Cover-equivalent legacy blocks
 * are removed from the lower narrative so the opening visual is never repeated.
 * Distinct films that merely share the poster remain in the body stream.
 */
export const splitProjectContent = (
  project: ProjectView,
  blocks: ContentBlockView[] = renderableProjectBlocks(project.contentBlocks),
): ProjectContentSplit => {
  const duplicateIndexes = new Set<number>();
  blocks.forEach((block, index) => {
    if (isCoverEquivalentBlock(project, block)) duplicateIndexes.add(index);
  });

  const captionIndexes = new Set<number>();
  const heroCaptions: CaptionBlock[] = [];
  blocks.forEach((block, index) => {
    if (block._type !== 'caption') return;
    const target = captionTargetIndex(blocks, index);
    if (target !== undefined && duplicateIndexes.has(target)) {
      captionIndexes.add(index);
      heroCaptions.push(block);
    }
  });

  // A page that opens on a film Asset with no uploaded loop leads with its
  // embedded (Vimeo/YouTube) film. A page opened from a still keeps the still.
  const opensOnEmbed = project.cover.mediaType === 'motion' && !project.cover.previewVideo;
  const embedIndex = project.template === 'video' && opensOnEmbed
    ? blocks.findIndex((block) => (block._type === 'heroVideo' || block._type === 'video') && hasEmbed(block.video))
    : -1;
  const embedHero = embedIndex >= 0 ? blocks[embedIndex] as ProjectMediaBlock : undefined;

  return {
    heroBlock: embedHero ?? makeCoverHero(project),
    heroCaptions,
    bodyBlocks: blocks.filter((_, index) => index !== embedIndex && !duplicateIndexes.has(index) && !captionIndexes.has(index)),
  };
};

/** Project pages show the hero plus at most this many images or films. */
export const PROJECT_BODY_MEDIA_LIMIT = 6;

const mediaWeight = (block: ProjectMediaBlock): number => (
  block._type === 'imagePair' || block._type === 'imageGrid' ? block.images.length : 1
);

/**
 * Keep pages short: the first `limit` images or films after the hero, then
 * credits and the next project. Grids are trimmed to the remaining budget, a
 * pair that no longer fits is dropped, and captions follow their media.
 * Text notes are kept; they are not media.
 */
export const capProjectMedia = (
  blocks: ContentBlockView[],
  limit = PROJECT_BODY_MEDIA_LIMIT,
): ContentBlockView[] => {
  let remaining = limit;
  const kept = new Map<number, ContentBlockView>();
  // Films are placed first so a long image grid can never push one off the page.
  blocks.forEach((block, index) => {
    if (!isProjectMediaBlock(block) || !isVideoBlock(block) || remaining < 1) return;
    kept.set(index, block);
    remaining -= 1;
  });
  blocks.forEach((block, index) => {
    if (!isProjectMediaBlock(block) || kept.has(index)) return;
    const weight = mediaWeight(block);
    if (weight <= remaining) {
      kept.set(index, block);
      remaining -= weight;
    } else if (block._type === 'imageGrid' && remaining > 0) {
      kept.set(index, {...block, images: block.images.slice(0, remaining)});
      remaining = 0;
    }
  });
  return blocks.flatMap((block, index) => {
    if (isProjectMediaBlock(block)) return kept.has(index) ? [kept.get(index)!] : [];
    if (block._type === 'caption') {
      const target = captionTargetIndex(blocks, index);
      return target === undefined || kept.has(target) ? [block] : [];
    }
    return [block];
  });
};

/**
 * A photo doorway changes only the presentation order. The Work document and
 * its URL identity stay the same: the clicked photo becomes the hero and the
 * rest of the set follows beneath it.
 */
export const selectWorkPhoto = (project: ProjectView, requestedPhotoId?: string): ProjectView => {
  if (project.template !== 'photo' || project.photos.length === 0) return project;
  const selected = project.photos.find((photo) => photo.id === requestedPhotoId)
    || project.photos.find((photo) => photo.id === project.defaultPhotoId)
    || project.photos[0];
  if (!selected) return project;

  const photoSources = new Set(project.photos.map((photo) => photo.image.src));
  const authoredBlocks = project.contentBlocks.filter((block) => {
    if (!isSingleImageBlock(block)) return true;
    return !photoSources.has(block.image.src);
  });
  const photoBlocks: ContentBlockView[] = project.photos
    .filter((photo) => photo.id !== selected.id)
    .map((photo, index) => ({
      _key: `${project.slug}-photo-${photo.id}`,
      _type: index % 3 === 0 ? 'fullBleedImage' : 'containedImage',
      image: photo.image,
      ...(index % 3 === 0 ? {} : {width: index % 2 === 0 ? 'wide' : 'medium', alignment: 'center'}),
    } as ContentBlockView));

  return {
    ...project,
    defaultPhotoId: selected.id,
    cover: {
      ...project.cover,
      poster: selected.image,
      mediaType: 'still',
      previewVideo: undefined,
      previewPosterOverride: undefined,
    },
    contentBlocks: [...photoBlocks, ...authoredBlocks],
  };
};

/**
 * Assets stay flat. A gallery doorway can select any visual Asset linked to
 * this Project without changing the Project's identity.
 */
export const selectWorkAsset = (project: ProjectView, requestedAssetId?: string): ProjectView => {
  if (project.assets.length === 0) return selectWorkPhoto(project, requestedAssetId);
  const selected = project.assets.find((asset) => asset.id === requestedAssetId)
    || project.assets.find((asset) => asset.slug === requestedAssetId)
    || project.assets[0];
  if (!selected?.poster) return project;

  const selectedPoster = selected.poster.src;
  const selectedVideo = selected.video?.src;
  const authoredBlocks = project.contentBlocks.filter((block) => {
    if (isSingleImageBlock(block)) return block.image.src !== selectedPoster;
    if (block._type !== 'heroVideo' && block._type !== 'video' && block._type !== 'shortLoop') {
      return true;
    }
    if (hasEmbed(block.video)) return true;
    return block.video.src !== selectedVideo && block.video.poster?.src !== selectedPoster;
  });
  const selectedEmbed = selected.kind === 'video' && !selectedVideo && selected.video && hasEmbed(selected.video)
    ? selected.video
    : undefined;
  if (selectedEmbed) {
    // The page opens on this Asset's own film: reuse its authored block when
    // there is one, otherwise play the Asset's Vimeo/YouTube link.
    const index = authoredBlocks.findIndex((block) => isVideoBlock(block) && block.video.providerId === selectedEmbed.providerId);
    const [film] = index >= 0 ? authoredBlocks.splice(index, 1) : [];
    authoredBlocks.unshift(film ?? { _key: `${selected.id}-film`, _type: 'heroVideo', video: selectedEmbed });
  }

  return {
    ...project,
    cover: {
      ...project.cover,
      poster: selected.poster,
      mediaType: selected.kind === 'video' && (selected.video?.src || selectedEmbed) ? 'motion' : 'still',
      previewVideo: selected.kind === 'video' ? selected.video?.src : undefined,
      previewPosterOverride: undefined,
      mobilePoster: undefined,
    },
    contentBlocks: authoredBlocks,
  };
};

const defaultTitleTreatment = (variant: ProjectLayoutVariant): TitleTreatment => {
  if (variant === 'experimental') return 'split';
  if (variant === 'cinematic') return 'oversized';
  if (variant === 'photoEssay') return 'stacked';
  return 'standard';
};

const defaultHeroTreatment = (variant: ProjectLayoutVariant): HeroTreatment => {
  if (variant === 'cinematic') return 'fullViewport';
  if (variant === 'experimental') return 'masked';
  if (variant === 'campaign') return 'split';
  return 'contained';
};

export const resolveProjectPresentation = (project: ProjectView): ProjectPresentation => {
  const raw = project as unknown as Record<string, unknown>;
  const layoutVariant: ProjectLayoutVariant = project.template === 'photo' ? 'photoEssay' : 'cinematic';
  const accentColor = hasText(raw.accentColor) && /^#[\da-f]{6}$/iu.test(raw.accentColor)
    ? raw.accentColor
    : undefined;

  return {
    layoutVariant,
    projectTheme: projectThemes.has(raw.projectTheme as ProjectTheme)
      ? raw.projectTheme as ProjectTheme
      : 'light',
    accentColor,
    titleTreatment: titleTreatments.has(raw.titleTreatment as TitleTreatment)
      ? raw.titleTreatment as TitleTreatment
      : defaultTitleTreatment(layoutVariant),
    heroTreatment: heroTreatments.has(raw.heroTreatment as HeroTreatment)
      ? raw.heroTreatment as HeroTreatment
      : defaultHeroTreatment(layoutVariant),
    motionIntensity: motionIntensities.has(raw.motionIntensity as MotionIntensity)
      ? raw.motionIntensity as MotionIntensity
      : 'medium',
  };
};

export const projectPresentationStyle = (presentation: ProjectPresentation) => (
  presentation.accentColor ? `--project-accent:${presentation.accentColor}` : undefined
);
