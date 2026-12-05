import {hasEligibleEnabledReel, withPublicContentBlocks} from '../../src/lib/content/publication';
import { describe, expect, it } from 'vitest';
import canonicalFixtureProjectsJson from '../../../content/projects.json';
import canonicalFixtureSettingsJson from '../../../content/site-settings.json';
import localFixtureProjectsJson from '../../src/content/local/projects.json';
import localFixtureSettingsJson from '../../src/content/local/site-settings.json';
import {
  adjacentProjects,
  buildWorkGallery,
  hiddenAssetWorks,
  getContentMode,
  getFixtureProjects,
  isProductionEligible,
  isProductionEligibleNote,
  normalizeProject,
  normalizeSiteSettings,
  safeApprovedWatchUrl,
  safeHostedVideoUrl,
  sortProjects,
} from '../../src/lib/content';

interface RawFixtureBlock {
  _key?: string;
  _type?: string;
  source?: unknown;
  sourceDurationSeconds?: unknown;
  accessibleDescription?: unknown;
  body?: unknown;
  text?: unknown;
  alignment?: unknown;
  maxWidth?: unknown;
  needsReview?: unknown;
  prototypeOnly?: unknown;
}

interface RawFixtureProject {
  slug: string;
  role?: string;
  shortDescription?: string;
  whatWeDid?: string[];
  credits?: Array<{ label?: string; value?: string }>;
  cover?: { previewVideo?: string; previewIsPlaceholder?: boolean };
  contentBlocks: RawFixtureBlock[];
}

const localFixtureProjects = localFixtureProjectsJson as RawFixtureProject[];
const canonicalFixtureProjects = canonicalFixtureProjectsJson as RawFixtureProject[];
const oliverFilmSlugs = new Set([
  'mercury-an-unexpected-life',
  'tour-de-france-x-toyota',
  'humu-make-work-better-holly',
  'olympics-toyota-in-due-time',
  'mercury-one-of-the-greats',
]);

const reviewTime = new Date('2026-08-14T12:00:00.000Z');

function approvedRawProject() {
  return {
    visible: true,
    needsReview: false,
    doNotPublishWithoutExplicitApproval: false,
    title: 'Approved work',
    slug: 'approved-work',
    types: ['Photography'],
    cover: {
      poster: {
        asset: { url: 'https://cdn.sanity.io/images/example/poster.jpg' },
        alt: 'Approved cover image',
      },
      previewIsPlaceholder: false,
    },
    assets: [{
      _id: 'asset-approved',
      slug: 'approved-asset',
      kind: 'image',
      image: {
        asset: {url: 'https://cdn.sanity.io/images/example/asset.jpg'},
        alt: 'Approved flat project asset',
      },
      alt: 'Approved flat project asset',
    }],
    publishAt: '2026-08-13T12:00:00.000Z',
    contentBlocks: [
      {
        _type: 'containedImage',
        image: {
          asset: { url: 'https://cdn.sanity.io/images/example/detail.jpg' },
          alt: 'Approved project detail',
        },
      },
    ],
  };
}

describe('content mode', () => {
  it('builds hidden pages for single photos and films, never listed or indexed', () => {
    const [film, blocked] = [
      hiddenAssetWorks([{
        asset: {
          _id: 'asset-film',
          slug: 'wild-oyster-promo',
          kind: 'video',
          videoUrl: 'https://vimeo.com/1220485701/2a33428db4',
          poster: {asset: {url: 'https://cdn.sanity.io/images/example/film.jpg'}},
          alt: 'A boat on an oyster farm',
        },
        projectTitle: 'Wild Oyster Project — Promo',
        projectClient: 'Wild Oyster Project',
      }]),
      hiddenAssetWorks([{asset: {_id: 'b', slug: 'b', kind: 'image', needsReview: true, image: {asset: {url: 'https://cdn.sanity.io/images/example/b.jpg'}}, alt: 'B'}}]),
    ];
    expect(film).toHaveLength(1);
    expect(film[0]).toMatchObject({
      title: 'Wild Oyster Project — Promo',
      client: 'Wild Oyster Project',
      page: 'byLink',
      unlisted: true,
      seo: {noIndex: true},
      assets: [{slug: 'wild-oyster-promo', kind: 'video'}],
    });
    expect(blocked).toHaveLength(0);
  });

  it('shows a finished photo in no Project as its own pop-up tile', () => {
    const settings = normalizeSiteSettings({workPage: {gallery: [{
      _key: 'loose',
      assetId: 'asset-loose',
      looseAsset: {
        _id: 'asset-loose',
        slug: 'loose-photo',
        title: 'Internal title',
        kind: 'image',
        clientLabel: 'ESTEE LAUDER',
        image: {asset: {url: 'https://cdn.sanity.io/images/example/loose.jpg'}},
        alt: 'A red suit',
      },
    }, {_key: 'blocked', assetId: 'asset-blocked', looseAsset: {_id: 'asset-blocked', slug: 'blocked', kind: 'image', needsReview: true, image: {asset: {url: 'https://cdn.sanity.io/images/example/blocked.jpg'}}, alt: 'Blocked'}}]}}, 'production');
    const [entry, ...rest] = buildWorkGallery([], settings.workGallery);

    expect(rest).toHaveLength(0);
    expect(entry).toMatchObject({popup: true, asset: {id: 'asset-loose', clientLabel: 'ESTEE LAUDER'}});
    expect(entry!.work).toMatchObject({title: 'ESTEE LAUDER', client: 'ESTEE LAUDER', page: 'notYet'});
    expect(entry!.image.src).toContain('loose.jpg');
  });

  it('accepts the public Vimeo reel and rejects management or unrelated URLs', () => {
    const reel = (vimeoUrl: string) => normalizeSiteSettings({workPage: {reel: {enabled: true, vimeoUrl}}}, 'production').reel;
    expect(reel('https://vimeo.com/1043174924').vimeoUrl).toBe('https://vimeo.com/1043174924');
    expect(hasEligibleEnabledReel(reel('https://vimeo.com/1043174924'))).toBe(true);
    expect(hasEligibleEnabledReel(reel('https://vimeo.com/manage/videos/1043174924'))).toBe(false);
    expect(reel('https://vimeo.com/manage/videos/1043174924').vimeoUrl).toBeUndefined();
    expect(reel('https://example.com/1043174924').vimeoUrl).toBeUndefined();
    expect(reel('https://www.youtube.com/watch?v=abcdefghijk').vimeoUrl).toBeUndefined();
  });
  it('normalizes BTS artwork, caption controls and enquiry confirmation without changing defaults', () => {
    const defaults = normalizeSiteSettings({}, 'production');
    expect([defaults.btsArtworkMode, defaults.btsShowCaptions, defaults.btsShowNumbers]).toEqual(['default', true, true]);
    const image = {asset: {url: 'https://cdn.sanity.io/images/7un4plyu/production/art-640x960.png'}};
    const settings = normalizeSiteSettings({workPage: {
      btsArtworkMode: 'custom', btsShowCaptions: false, btsShowNumbers: false,
      behindTheScenes: [{workId: 'work-1', btsCaption: '  On set  '}],
      btsArtworks: [
        {_key: 'first', image, afterPhoto: 0, size: 'large', tilt: 'left'},
        {_key: 'hidden', image, hidden: true},
        {_key: 'missing'},
        {_key: 'unsafe', image: {asset: {url: 'javascript:alert(1)'}}},
        {_key: 'last', image, afterPhoto: -5, size: 'invalid', tilt: 'invalid'},
      ],
    }, contactPage: {confirmationMessage: '  Thanks, we will reply soon.  '}}, 'production');
    expect(settings.btsArtworks).toHaveLength(2);
    expect(settings.btsArtworks?.[0]).toMatchObject({key: 'first', afterPhoto: 0, size: 'large', tilt: 'left'});
    expect(settings.btsArtworks?.[1]).toMatchObject({key: 'last', afterPhoto: 2, size: 'standard', tilt: 'right'});
    expect(settings.btsGallery?.[0]?.btsCaption).toBe('On set');
    expect(settings.btsShowCaptions).toBe(false);
    expect(settings.btsShowNumbers).toBe(false);
    expect(settings.confirmationMessage).toBe('Thanks, we will reply soon.');
  });
  it('defaults display controls and accepts explicit counts and hidden sections', () => {
    const defaults = normalizeSiteSettings({}, 'production');
    expect([defaults.galleryCount, defaults.btsCount, defaults.showBts, defaults.showReel, defaults.btsUseFallback]).toEqual([16, 12, true, true, true]);
    const settings = normalizeSiteSettings({workPage: {galleryCount: 7, btsCount: 5, showBts: false, btsUseFallback: false, reel: {visible: false}, seo: {metaTitle: 'Our work'}}}, 'production');
    expect([settings.galleryCount, settings.btsCount, settings.showBts, settings.showReel, settings.btsUseFallback]).toEqual([7, 5, false, false, false]);
    expect(settings.workSeo?.metaTitle).toBe('Our work');
    for (const galleryCount of [0, -1, 41, 3.5, '20', null]) expect(normalizeSiteSettings({workPage: {galleryCount}}, 'production').galleryCount).toBe(16);
  });
  it('uses the dedicated splash selection and rejects incomplete or unsafe media pairs', () => {
    const video = {asset: {url: 'https://cdn.sanity.io/files/7un4plyu/production/splash.mp4'}};
    const poster = {asset: {url: 'https://cdn.sanity.io/images/7un4plyu/production/still-1920x1080.jpg'}};
    const settings = (splash: unknown) => normalizeSiteSettings({workPage: {splash}}, 'production').splash;
    expect(settings({video, poster})?.video).toBe(video.asset.url);
    expect(settings({video, poster})?.poster.src).toContain('still-1920x1080.jpg');
    expect(settings(undefined)).toBeUndefined();
    expect(settings({video})).toBeUndefined();
    expect(settings({poster})).toBeUndefined();
    expect(settings({video: {asset: {url: 'https://untrusted.example/clip.mp4'}}, poster})).toBeUndefined();
    expect(settings({video, poster: {...poster, needsReview: true}})).toBeUndefined();
  });
  it('projects a valid enquiry endpoint while leaving unconfigured or unsafe destinations disabled', () => {
    expect(normalizeSiteSettings({contactPage: {formspreeEndpoint: 'https://formspree.io/f/abcdefgh'}}, 'production')
      .formspreeEndpoint).toBe('https://formspree.io/f/abcdefgh');
    expect(normalizeSiteSettings({contactPage: {formspreeEndpoint: 'https://elsewhere.test/collect'}}, 'production')
      .formspreeEndpoint).toBeUndefined();
    expect(normalizeSiteSettings({}, 'production').formspreeEndpoint).toBeUndefined();
  });
  it('requires the explicit production value', () => {
    expect(getContentMode('production')).toBe('production');
    expect(getContentMode('prototype')).toBe('prototype');
    expect(getContentMode('preview')).toBe('preview');
    expect(getContentMode(undefined)).toBe('prototype');
  });
});

describe('About page availability', () => {
  it('uses safe copy defaults and accepts About-page text overrides', () => {
    expect(normalizeSiteSettings({}, 'production').aboutPage.closingHeadline)
      .toBe('What should we make next?');
    expect(normalizeSiteSettings({
      aboutPage: {openingHeadline: 'A custom opening.'},
    }, 'production').aboutPage.openingHeadline).toBe('A custom opening.');
  });
});

describe('fixture ordering', () => {
  it('returns all 16 provisional records in the exact editorial order', () => {
    const projects = getFixtureProjects();

    expect(projects).toHaveLength(16);
    expect(projects.map((project) => project.homeOrder)).toEqual([
      10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160,
    ]);
    expect(projects.map((project) => project.slug)).toEqual([
      'arc',
      'mercury-an-unexpected-life',
      'native-cucumber-mint-stop-motion',
      'tour-de-france-x-toyota',
      'cradlewise',
      'humu-make-work-better-holly',
      'dune-tansy',
      'olympics-toyota-in-due-time',
      'fellow',
      'mercury-one-of-the-greats',
      'brava',
      'specialized-globe',
      'molekule-in-office',
      'miss-jones-pancake',
      'chanel-test',
      'untitled-portfolio-film',
    ]);
  });

  it('sorts a copy by order and then title without mutating the input', () => {
    const input = [
      { homeOrder: 20, title: 'Second' },
      { homeOrder: 10, title: 'Zulu' },
      { homeOrder: 10, title: 'Alpha' },
    ];

    expect(sortProjects(input).map((item) => item.title)).toEqual(['Alpha', 'Zulu', 'Second']);
    expect(input.map((item) => item.title)).toEqual(['Second', 'Zulu', 'Alpha']);
  });
});

describe('site settings content', () => {
  it('keeps the canonical seed and prototype runtime settings in exact sync', () => {
    expect(localFixtureSettingsJson).toEqual(canonicalFixtureSettingsJson);
  });

  it('normalizes the supplied NW artwork for full, compact, and metadata use', () => {
    const settings = normalizeSiteSettings(localFixtureSettingsJson, 'prototype');

    expect(settings.wordmark).toEqual({
      src: '/media/brand/new-black.svg',
      width: 1641,
      height: 824,
    });
    expect(settings.compactMark).toEqual(settings.wordmark);
    expect(settings.defaultSeo.shareImage).toEqual(expect.objectContaining({
      src: '/media/brand/social-share-v2.png',
      width: 1200,
      height: 630,
    }));
    expect(settings.defaultSeo.shareImageAlt).toBe('New Work Agency');
  });

  it('does not use removed legacy page fields outside prototype mode', () => {
    const normalized = normalizeSiteSettings(localFixtureSettingsJson, 'production');

    expect(normalized.manifesto).toBeUndefined();
    expect(normalized.notesEnabled).toBe(false);
  });
});

describe('production eligibility', () => {
  it('accepts a complete, approved, already-published record', () => {
    expect(isProductionEligible(approvedRawProject(), reviewTime)).toBe(true);
  });

  it.each([
    ['hidden project', { visible: false }],
    ['project awaiting review', { needsReview: true }],
    ['explicit approval block', { doNotPublishWithoutExplicitApproval: true }],
    ['missing title', { title: '' }],
    ['missing slug', { slug: '' }],
    ['future publication', { publishAt: '2026-08-15T12:00:00.000Z' }],
    ['missing content', { contentBlocks: [] }],
  ])('rejects a %s', (_label, override) => {
    expect(isProductionEligible({ ...approvedRawProject(), ...override }, reviewTime)).toBe(false);
  });

  it('needs no separate approval once a Project is published', () => {
    expect(isProductionEligible({ ...approvedRawProject(), editorialStatus: 'draft' }, reviewTime)).toBe(true);
  });

  it('accepts a Feature project with no page sections', () => {
    expect(isProductionEligible({ ...approvedRawProject(), template: 'feature', contentBlocks: [] }, reviewTime)).toBe(true);
  });

  it('keeps a Feature project but drops page sections that are not fit to show', () => {
    const project = approvedRawProject();
    const fit = project.contentBlocks[0]!;
    const feature = {
      ...project,
      template: 'feature',
      contentBlocks: [
        fit,
        { ...fit, needsApprovedMaster: true },
        { _type: 'containedImage', alt: 'Words without an image' },
      ],
    };

    expect(isProductionEligible(feature, reviewTime)).toBe(true);
    expect(withPublicContentBlocks(feature).contentBlocks).toEqual([fit]);
  });

  it('leaves the page sections of other templates untouched', () => {
    const project = { ...approvedRawProject(), template: 'photo' };

    expect(withPublicContentBlocks(project)).toBe(project);
  });

  it('rejects a project without a cover poster', () => {
    const project = approvedRawProject();
    project.cover.poster = undefined as never;

    expect(isProductionEligible(project, reviewTime)).toBe(false);
  });

  it('rejects placeholder cover motion', () => {
    const project = approvedRawProject();
    project.cover.previewIsPlaceholder = true;

    expect(isProductionEligible(project, reviewTime)).toBe(false);
  });

  it.each([
    'needsReview',
    'prototypeOnly',
    'needsApprovedEmbed',
    'needsApprovedMaster',
    'altNeedsReview',
    'previewIsPlaceholder',
    'doNotPublishWithoutExplicitApproval',
  ])('rejects content carrying the %s safety flag', (flag) => {
    const project = approvedRawProject();

    expect(isProductionEligible({
      ...project,
      contentBlocks: [{ ...project.contentBlocks[0], [flag]: true }],
    }, reviewTime)).toBe(false);
  });

  it('rejects safety flags nested on media assets', () => {
    const project = approvedRawProject();
    (project.contentBlocks[0]!.image as Record<string, unknown>).needsApprovedMaster = true;

    expect(isProductionEligible(project, reviewTime)).toBe(false);
  });

  it('rejects a single-image block with alt text but no image asset', () => {
    const project = approvedRawProject();
    project.contentBlocks = [{ _type: 'containedImage', alt: 'Words without an image' }] as never;

    expect(isProductionEligible(project, reviewTime)).toBe(false);
  });

  it('rejects unapproved or non-playable remote media URLs', () => {
    const project = approvedRawProject();
    project.contentBlocks = [{
      _type: 'video',
      poster: { asset: { url: 'https://cdn.sanity.io/images/example/poster.jpg' } },
      remoteSource: 'https://unapproved.invalid/film.mp4',
    }] as never;
    expect(isProductionEligible(project, reviewTime)).toBe(false);

    expect(safeHostedVideoUrl('https://vimeo.com/12345')).toBeUndefined();
    expect(safeHostedVideoUrl('https://cdn.sanity.io/files/demo/prod/film.mp4')).toContain('cdn.sanity.io');
    expect(safeApprovedWatchUrl('https://vimeo.com/12345')).toContain('vimeo.com');
    expect(safeApprovedWatchUrl('https://unapproved.invalid/watch')).toBeUndefined();
  });

  it('requires complete, approved note media', () => {
    const note = {
      title: 'A note', slug: 'a-note', date: '2026-08-13', summary: 'A concise summary.',
      media: {
        kind: 'video',
        poster: { asset: { url: 'https://cdn.sanity.io/images/example/poster.jpg' } },
        remoteUrl: 'https://vimeo.com/12345',
        remotePlayerId: '12345',
      },
    };
    expect(isProductionEligibleNote(note)).toBe(true);
    expect(isProductionEligibleNote({
      ...note,
      media: { ...note.media, remoteUrl: 'https://unapproved.invalid/video' },
    })).toBe(false);
  });

  it('rejects malformed or mismatched player identities', () => {
    expect(safeApprovedWatchUrl('https://youtube.com/watch?v=short')).toBeUndefined();
    expect(safeApprovedWatchUrl('https://youtube.com/channel/example')).toBeUndefined();
    expect(safeApprovedWatchUrl('https://youtu.be/dQw4w9WgXcQ')).toContain('youtu.be');
  });
});

describe('Sanity image normalization', () => {
  it('applies crop metadata and lets the Studio hotspot override the fixture focal point', () => {
    const base = approvedRawProject();
    const project = {
      ...base,
      cover: {
        ...base.cover,
        focalPoint: { x: 0.1, y: 0.1 },
        alt: 'Approved cover',
        poster: {
          asset: {
            url: 'https://cdn.sanity.io/images/example/poster.jpg',
            width: 1000,
            height: 800,
          },
          crop: { left: 0.1, right: 0.1, top: 0.1, bottom: 0.1 },
          hotspot: { x: 0.8, y: 0.4 },
        },
      },
    };

    const normalized = normalizeProject(project);
    expect(normalized.cover.poster.src).toContain('rect=100,80,800,640');
    expect(normalized.cover.poster).toMatchObject({
      width: 800,
      height: 640,
      objectPosition: '88% 38%',
    });
  });
});

describe('CMS view normalization', () => {
  it('preserves safe portable-text structure while dropping unsafe links', () => {
    const project = approvedRawProject();
    project.contentBlocks = [{
      _key: 'text-1',
      _type: 'textNote',
      body: [{
        _key: 'paragraph-1',
        _type: 'block',
        style: 'h2',
        children: [
          { _type: 'span', text: 'A marked note', marks: ['strong', 'unsafe-link'] },
        ],
        markDefs: [{ _key: 'unsafe-link', _type: 'link', href: 'javascript:alert(1)' }],
      }],
    }] as never;

    const block = normalizeProject(project).contentBlocks[0];
    expect(block?._type).toBe('textNote');
    if (block?._type === 'textNote') {
      expect(block.richText?.[0]).toMatchObject({
        style: 'h2',
        spans: [{ text: 'A marked note', marks: ['strong'], link: undefined }],
      });
    }
  });

  it('keeps zero as a valid home order and sanitizes optional credit URLs', () => {
    const project = {
      ...approvedRawProject(),
      homeOrder: 0,
      credits: [{ label: 'Director', value: 'A Person', url: 'javascript:alert(1)' }],
    };
    const normalized = normalizeProject(project);

    expect(normalized.homeOrder).toBe(0);
    expect(normalized.credits).toEqual([{ _key: undefined, label: 'Director', value: 'A Person', url: undefined }]);
  });

  it('normalizes the complete optional presentation contract', () => {
    const normalized = normalizeProject({
      ...approvedRawProject(),
      homeCardSize: 'large',
      homeColumn: 3,
      homeOffset: 42.4,
      homeTreatment: 'masked',
      projectTheme: 'accent',
      accentColor: '#a1b2c3',
      titleTreatment: 'split',
      heroTreatment: 'fullViewport',
      layoutVariant: 'campaign',
      motionIntensity: 'high',
    });

    expect(normalized).toMatchObject({
      homeCardSize: 'large',
      homeColumn: 3,
      homeOffset: 42,
      homeTreatment: 'masked',
      projectTheme: 'accent',
      accentColor: '#A1B2C3',
      titleTreatment: 'split',
      heroTreatment: 'fullViewport',
      layoutVariant: 'campaign',
      motionIntensity: 'high',
    });
  });

  it('uses safe fallbacks for missing or malformed presentation fields', () => {
    const normalized = normalizeProject({
      ...approvedRawProject(),
      homeCardSize: 'huge',
      homeColumn: 5,
      homeOffset: 999,
      homeTreatment: 'unsafe',
      projectTheme: 'neon',
      accentColor: 'url(javascript:alert(1))',
      titleTreatment: 'unknown',
      heroTreatment: 'unknown',
      layoutVariant: 'unknown',
      motionIntensity: 'extreme',
    });

    expect(normalized).toMatchObject({
      homeCardSize: 'standard',
      homeColumn: undefined,
      homeOffset: 320,
      homeTreatment: 'standard',
      projectTheme: 'light',
      accentColor: undefined,
      titleTreatment: 'standard',
      heroTreatment: 'contained',
      layoutVariant: 'photoEssay',
      motionIntensity: 'medium',
    });
  });
});

describe('fixture media normalization', () => {
  it('maps every seed project to a valid, varied presentation without enabling a wide feature', () => {
    const projects = getFixtureProjects();

    expect(new Set(projects.map((project) => project.layoutVariant))).toEqual(new Set([
      'cinematic',
      'photoEssay',
      'campaign',
      'experimental',
    ]));
    expect(new Set(projects.map((project) => project.homeTreatment)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(projects.map((project) => project.projectTheme)).size).toBe(4);
    expect(projects.every((project) => project.homeColumn && project.homeColumn >= 1 && project.homeColumn <= 4)).toBe(true);
    expect(new Set(projects.map((project) => project.homeColumn))).toEqual(new Set([1, 2, 3, 4]));
    expect(projects.every((project) => project.homeCardSize !== 'wide')).toBe(true);
    expect(projects.every((project) => /^#[0-9A-F]{6}$/u.test(project.accentColor || ''))).toBe(true);
  });

  it('maps local assets to public media paths without presenting draft alt text as approved copy', () => {
    const arc = getFixtureProjects().find((project) => project.slug === 'arc');

    expect(arc).toBeDefined();
    expect(arc?.cover.poster).toMatchObject({
      src: '/media/images/michael/michael_arc_product.webp',
      alt: '',
      needsReview: true,
      objectPosition: '50% 50%',
    });
    expect(arc?.cover.poster.width).toBeGreaterThan(0);
    expect(arc?.cover.poster.height).toBeGreaterThan(0);
    expect(arc).not.toHaveProperty('sourcePage');

    const block = arc?.contentBlocks[0];
    expect(block?._type).toBe('containedImage');
    if (block?._type === 'containedImage') {
      expect(block.image).toMatchObject({
        src: '/media/images/michael/michael_arc_product.webp',
        alt: '',
        needsReview: true,
      });
    }
  });

  it('preserves motion safety metadata while normalizing sources', () => {
    const projects = getFixtureProjects();
    const native = projects.find((project) => project.slug === 'native-cucumber-mint-stop-motion');
    const mercury = projects.find((project) => project.slug === 'mercury-an-unexpected-life');

    expect(native?.cover).toMatchObject({
      mediaType: 'motion',
      previewVideo: '/media/video-previews/michael/michael_native_stop_motion_clip.mp4',
      previewIsPlaceholder: false,
    });
    const loop = native?.contentBlocks.find((block) => block._type === 'shortLoop');
    expect(loop?._type).toBe('shortLoop');
    if (loop?._type === 'shortLoop') {
      expect(loop.video).toMatchObject({
        src: '/media/video-previews/michael/michael_native_stop_motion_clip.mp4',
        prototypeOnly: true,
        accessibleDescription: native?.title,
      });
      expect(loop.autoplayPolicy).toBe('never');
    }

    expect(mercury?.cover.previewIsPlaceholder).toBe(false);
    expect(mercury?.cover.previewVideo).toMatch(/gallery-cut-08s\.mp4$/u);
    const hero = mercury?.contentBlocks.find((block) => block._type === 'heroVideo');
    expect(hero?._type).toBe('heroVideo');
    if (hero?._type === 'heroVideo') {
      expect(hero.video).toMatchObject({
        provider: 'vimeo',
        providerId: '867257158',
        externalUrl: 'https://vimeo.com/867257158',
        needsApprovedEmbed: true,
        sourceDurationSeconds: 190,
      });
    }
  });

});

describe('prototype project detail copy', () => {
  it.each([
    ['local runtime mirror', localFixtureProjects],
    ['canonical seed source', canonicalFixtureProjects],
  ] as const)('uses real supplied-film gallery cuts for every Oliver cover in the %s', (_label, projects) => {
    const oliverProjects = projects.filter((project) => oliverFilmSlugs.has(project.slug));

    expect(oliverProjects).toHaveLength(5);
    for (const project of oliverProjects) {
      expect(project.cover?.previewVideo).toMatch(/gallery-cut-08s\.mp4$/u);
      expect(project.cover?.previewIsPlaceholder).toBe(false);
    }
  });

  it.each([
    ['local runtime mirror', localFixtureProjects],
    ['canonical seed source', canonicalFixtureProjects],
  ] as const)('keeps two deterministic, publication-blocked text notes in every %s record', (_label, projects) => {
    const allKeys = new Set<string>();

    expect(projects).toHaveLength(16);
    for (const project of projects) {
      const notes = project.contentBlocks.filter((block) => block._type === 'textNote');

      expect(notes).toHaveLength(2);
      expect(notes.map((note) => note._key)).toEqual([
        `${project.slug}-prototype-copy-01`,
        `${project.slug}-prototype-copy-02`,
      ]);
      if (oliverFilmSlugs.has(project.slug)) {
        expect([project.contentBlocks[0], project.contentBlocks.at(-1)]).toEqual(notes);
      } else {
        expect(project.contentBlocks.slice(-2)).toEqual(notes);
      }
      expect(notes.map((note) => note.alignment)).toEqual(['left', 'center']);
      expect(notes.map((note) => note.maxWidth)).toEqual(['medium', 'narrow']);

      for (const note of notes) {
        expect(note).toMatchObject({
          _type: 'textNote',
          needsReview: true,
          prototypeOnly: true,
        });
        expect(note).toHaveProperty('body');
        expect(note).not.toHaveProperty('text');
        expect(String(note.body)).toMatch(/Lorem ipsum|Ut enim ad minim veniam/u);
        expect(allKeys.has(String(note._key))).toBe(false);
        allKeys.add(String(note._key));
      }
    }

    expect(allKeys.size).toBe(32);
  });

  it.each([
    ['local runtime mirror', localFixtureProjects],
    ['canonical seed source', canonicalFixtureProjects],
  ] as const)('orders the five Oliver films as copy, stills, player, copy in the %s', (_label, projects) => {
    const films = projects.filter((project) => oliverFilmSlugs.has(project.slug));

    expect(films).toHaveLength(5);
    for (const project of films) {
      expect(project.contentBlocks.map((block) => block._type)).toEqual([
        'textNote',
        'imageGrid',
        'heroVideo',
        'textNote',
      ]);
      expect(project.contentBlocks.map((block) => block._key)).toEqual([
        `${project.slug}-prototype-copy-01`,
        `${project.slug}-block-02`,
        `${project.slug}-block-01`,
        `${project.slug}-prototype-copy-02`,
      ]);
    }
  });

  it('keeps canonical CMS seed copy aligned with the local runtime mirror', () => {
    const canonicalBySlug = new Map(canonicalFixtureProjects.map((project) => [project.slug, project]));

    expect(canonicalFixtureProjects.map((project) => project.slug)).toEqual(
      localFixtureProjects.map((project) => project.slug),
    );
    for (const localProject of localFixtureProjects) {
      const canonicalProject = canonicalBySlug.get(localProject.slug);
      expect(canonicalProject).toBeDefined();
      expect(canonicalProject).toMatchObject({
        role: localProject.role,
        shortDescription: localProject.shortDescription,
        whatWeDid: localProject.whatWeDid,
        credits: localProject.credits,
      });
      expect(canonicalProject?.contentBlocks.map((block) => block._key)).toEqual(
        localProject.contentBlocks.map((block) => block._key),
      );
    }
  });

  it('retains the sourced role and description copy in the first five records', () => {
    expect(canonicalFixtureProjects.slice(0, 5)).toMatchObject([
      {
        slug: 'mercury-an-unexpected-life',
        role: 'Director, Producer',
        shortDescription: 'A profile of Mercury founder Helen Mayer and how unexpected parenthood shaped her leadership.',
      },
      {
        slug: 'tour-de-france-x-toyota',
        role: 'Director',
        shortDescription: 'A gritty, high-velocity Toyota Tacoma spot with cyclist Nate Mesmer in the Marin Headlands.',
      },
      {
        slug: 'humu-make-work-better-holly',
        shortDescription: "A friendly product explainer translating Humu's data-driven workplace nudges into an approachable story.",
      },
      {
        slug: 'olympics-toyota-in-due-time',
        role: 'Director, DP, Editor',
        shortDescription: 'Toyota athlete Alex Massialas trains while the postponed Tokyo Olympics remain uncertain during COVID-19.',
      },
      {
        slug: 'mercury-one-of-the-greats',
        role: 'Director, Producer',
        shortDescription: 'A profile of Josh Fabian, competitive gaming, and his ambition for Metafy and gaming communities.',
      },
    ]);
  });
});

describe('project adjacency', () => {
  const projects = getFixtureProjects();

  it('uses the curated order without wrapping at either edge', () => {
    expect(adjacentProjects(projects, 'arc')).toMatchObject({
      previous: undefined,
      next: { slug: 'mercury-an-unexpected-life' },
    });
    expect(adjacentProjects(projects, 'untitled-portfolio-film')).toMatchObject({
      previous: { slug: 'chanel-test' },
      next: undefined,
    });
  });

  it('returns the immediate neighbors for a middle project', () => {
    expect(adjacentProjects(projects, 'native-cucumber-mint-stop-motion')).toMatchObject({
      previous: { slug: 'mercury-an-unexpected-life' },
      next: { slug: 'tour-de-france-x-toyota' },
    });
  });

  it('returns no neighbors for an unknown slug', () => {
    expect(adjacentProjects(projects, 'not-a-project')).toEqual({
      previous: undefined,
      next: undefined,
    });
  });
});

describe('Oliver CMS controls', () => {
  it('keeps the selected defaults and accepts client edits without restoring retired layouts', () => {
    const defaults = normalizeSiteSettings({}, 'production');
    expect(defaults.tickerWords).toEqual(['Film + photo', 'In production']);
    expect(defaults.tickerCities).toEqual(['sf','la','nyc']);
    expect(defaults.footer.tickerWords).toEqual(['Arriving','In transit','Departing','Early']);
    const settings = normalizeSiteSettings({
      headerDescriptor: 'Film production\nPhotography',
      workPage: {tickerWords: ['  New projects  ', '', 'Open for enquiries'], tickerCities: [], btsHeading: 'On set', btsSubtitle: '', behindTheScenes: [{_key: 'bts-1', workId: 'drafts.work-1', assetId: 'asset-1'}]},
      footer: {calloutText: 'Let’s make something.', tickerWords: ['Boarding'], featuredHeading: 'Projects'},
      contactPage: {email: 'hello@lorem.ipsum', location: 'Line one\nLine two', socialLinks: []},
    }, 'production');
    expect(settings.headerDescriptor).toBe('Film production\nPhotography');
    expect(settings.tickerWords).toEqual(['New projects', 'Open for enquiries']);
    expect(settings.tickerCities).toEqual([]);
    expect(settings.btsGallery?.[0]).toMatchObject({workId: 'work-1', assetId: 'asset-1'});
    expect(settings.btsSubtitle).toBe('');
    expect(settings.footer.calloutText).toBe('Let’s make something.');
    expect(settings.footer.tickerWords).toEqual(['Boarding']);
    expect(settings.contactEmail).toBe('hello@lorem.ipsum');
    expect(settings.location).toBe('Line one\nLine two');
    expect(settings.socialLinks).toEqual([]);
  });
  it('rejects unknown city keys and safely falls back from empty ticker copy', () => {
    const settings = normalizeSiteSettings({workPage: {tickerCities: ['nyc','bad','nyc','sf'], tickerWords: ['', null]}, footer: {tickerWords: []}}, 'production');
    expect(settings.tickerCities).toEqual(['nyc','sf']);
    expect(settings.tickerWords).toHaveLength(2);
    expect(settings.footer.tickerWords).toHaveLength(4);
  });
});

describe('editable V3 client logos', () => {
  it('uses review placeholders only before the collection exists; respects an editor clearing it', () => {
    expect(normalizeSiteSettings({}, 'prototype').footer.clientLogos).toHaveLength(6);
    expect(normalizeSiteSettings({footer: {clientLogos: []}}, 'production').footer.clientLogos).toEqual([]);
    // Removing every logo in Studio can leave the field unset: still none in production.
    expect(normalizeSiteSettings({footer: {}}, 'production').footer.clientLogos).toEqual([]);
  });
  it('keeps editor order, labels and optional destinations', () => {
    const logos = normalizeSiteSettings({footer: {clientLogos: [
      {_key: 'second', name: 'Client 02', url: 'https://example.com'},
      {_key: 'first', name: 'Client 01', projectId: 'selected-project'},
      {_key: 'empty'},
    ]}}, 'production').footer.clientLogos;
    expect(logos.map(logo => logo.name)).toEqual(['Client 02', 'Client 01']);
    expect(logos[0]?.url).toBe('https://example.com/');
    expect(logos[1]?.url).toBeUndefined();
    expect(logos[1]?.projectId).toBe('selected-project');
  });
});

describe('Feature Projects', () => {
  const sanityImage = (id: string) => ({
    asset: {_id: `image-${id}-1200x1500-webp`, url: `https://cdn.sanity.io/images/7un4plyu/production/${id}-1200x1500.webp`, metadata: {dimensions: {width: 1200, height: 1500}}},
  });
  const raw = (template: string) => ({
    _id: 'feature-work',
    title: 'Selected photography',
    slug: 'selected-photography',
    client: 'Studio',
    types: ['Photography'],
    template,
    cover: {poster: sanityImage('cover'), alt: 'Cover'},
    assets: [
      {_id: 'a1', kind: 'image', title: 'ESTEE LAUDER', slug: 'a1', image: sanityImage('a1'), alt: 'Portrait', clientLabel: 'Estée Lauder', caption: 'Campaign stills'},
      {_id: 'a2', kind: 'image', title: 'Still life', slug: 'a2', image: sanityImage('a2'), alt: 'Still life'},
    ],
  });

  it('reads the Project page state, also from the retired Feature and Hidden page settings', () => {
    const feature = normalizeProject(raw('feature'));
    expect(feature.page).toBe('notYet');
    expect(feature.template).toBe('photo');
    expect(normalizeProject(raw('photo')).page).toBe('live');
    expect(normalizeProject({...raw('photo'), unlisted: true})).toMatchObject({page: 'byLink', unlisted: true});
    expect(normalizeProject({...raw('photo'), pageStatus: 'notYet'}).page).toBe('notYet');
    expect(normalizeProject({...raw('feature'), pageStatus: 'live'}).page).toBe('live');
  });

  it('carries each Asset\'s own client label and caption', () => {
    const [first, second] = normalizeProject(raw('feature')).assets;
    expect(first).toMatchObject({clientLabel: 'Estée Lauder', caption: 'Campaign stills'});
    expect(second).not.toHaveProperty('clientLabel');
    expect(second).not.toHaveProperty('caption');
  });
});
