import { describe, expect, it } from 'vitest';
import { getFixtureProjects, splitHiddenProjects } from '../../src/lib/content';
import { inferredWorkTemplate } from '../../src/lib/content/normalization';
import { parseApprovedWatchUrl } from '../../shared/content-policy';
import {
  capProjectMedia,
  renderableProjectBlocks,
  resolveProjectPresentation,
  splitProjectContent,
} from '../../src/lib/project-layout';
import type { ContentBlockView, ProjectView } from '../../src/lib/types';

describe('project presentation routing', () => {
  it('reads the retired Featured template as Video with film and Photo without', () => {
    expect(inferredWorkTemplate(['Campaign'], undefined, 'featured', true)).toBe('video');
    expect(inferredWorkTemplate(['Campaign'], undefined, 'featured', false)).toBe('photo');
    expect(inferredWorkTemplate(['Film'], 'campaign')).toBe('video');
    expect(inferredWorkTemplate(['Photography'], 'experimental')).toBe('photo');
    expect(inferredWorkTemplate(['Film'], undefined, 'photo', true)).toBe('photo');
    expect(inferredWorkTemplate(['Photography'], undefined, 'video', false)).toBe('video');
    expect(inferredWorkTemplate(['Photography'])).toBe('photo');
    expect(inferredWorkTemplate(['Film'])).toBe('video');
  });

  it('routes legacy campaign art direction through the Video page and keeps safe overrides', () => {
    const fixture = getFixtureProjects()[0]!;
    const project = {
      ...fixture,
      template: 'video',
      layoutVariant: 'experimental',
      projectTheme: 'accent',
      accentColor: '#A1B2C3',
      titleTreatment: 'split',
      heroTreatment: 'masked',
      motionIntensity: 'high',
    } satisfies ProjectView;

    expect(resolveProjectPresentation(project)).toEqual({
      layoutVariant: 'cinematic',
      projectTheme: 'accent',
      accentColor: '#A1B2C3',
      titleTreatment: 'split',
      heroTreatment: 'masked',
      motionIntensity: 'high',
    });
  });

  it('infers a safe non-experimental layout for legacy records', () => {
    const fixture = getFixtureProjects().find((project) => project.types.includes('Film'))!;
    const project = {
      ...fixture,
      layoutVariant: undefined,
      projectTheme: undefined,
      accentColor: 'red; background: black',
      titleTreatment: undefined,
      heroTreatment: undefined,
      motionIntensity: undefined,
    } as unknown as ProjectView;

    expect(resolveProjectPresentation(project)).toEqual({
      layoutVariant: 'cinematic',
      projectTheme: 'light',
      accentColor: undefined,
      titleTreatment: 'oversized',
      heroTreatment: 'fullViewport',
      motionIntensity: 'medium',
    });
  });
});

describe('project block resilience', () => {
  it('keeps complete content blocks and removes empty or unknown ones', () => {
    const blocks = renderableProjectBlocks([
      {
        _key: 'image',
        _type: 'containedImage',
        image: { src: '/image.webp', width: 1200, height: 800, alt: 'A still' },
      },
      { _key: 'empty-video', _type: 'video', video: {} },
      { _key: 'empty-caption', _type: 'caption', text: '   ' },
      { _key: 'copy', _type: 'textNote', text: 'A complete note.' },
      { _key: 'unknown', _type: 'carousel', images: [] },
    ]);

    expect(blocks.map((block) => block._key)).toEqual(['image', 'copy']);
  });

  it('accepts a poster-only film fallback and rejects a broken image pair', () => {
    const blocks = renderableProjectBlocks([
      {
        _key: 'poster-film',
        _type: 'heroVideo',
        video: {
          poster: { src: '/poster.webp', width: 1920, height: 1080, alt: 'Film poster' },
        },
      },
      {
        _key: 'pair',
        _type: 'imagePair',
        images: [{ src: '/one.webp', width: 800, height: 1000, alt: 'Only image' }],
      },
    ]);

    expect(blocks.map((block) => block._key)).toEqual(['poster-film']);
  });
});

describe('project hero and body splitting', () => {
  it('builds a motion hero from the gallery cover while retaining distinct film playback below', () => {
    const project = getFixtureProjects().find((item) => item.slug === 'mercury-an-unexpected-life')!;
    const split = splitProjectContent(project);

    expect(split.heroBlock).toMatchObject({
      _key: 'mercury-an-unexpected-life-cover-hero',
      _type: 'shortLoop',
      autoplayPolicy: 'inViewMuted',
      video: {
        src: project.cover.previewVideo,
        poster: project.cover.poster,
        accessibleDescription: `${project.title} project preview`,
      },
    });
    expect(split.bodyBlocks.map((block) => block._type)).toContain('heroVideo');
    expect(split.bodyBlocks.map((block) => block._type)).toContain('imageGrid');
    expect(split.bodyBlocks.map((block) => block._key)).not.toContain(split.heroBlock._key);
  });

  it('builds a still hero from the gallery cover and removes its duplicate from the body', () => {
    const project = getFixtureProjects().find((item) => item.slug === 'arc')!;
    const split = splitProjectContent(project);

    expect(split.heroBlock).toMatchObject({
      _key: 'arc-cover-hero',
      _type: 'heroImage',
      image: project.cover.poster,
      displayWidth: 'contained',
    });
    expect(split.bodyBlocks.some((block) => (
      (block._type === 'heroImage'
        || block._type === 'fullBleedImage'
        || block._type === 'containedImage')
      && block.image.src === project.cover.poster.src
    ))).toBe(false);
  });

  it('moves captions associated with a removed cover duplicate into the hero', () => {
    const project = getFixtureProjects().find((item) => item.slug === 'arc')!;
    const split = splitProjectContent(project, [
      {
        _key: 'cover-copy',
        _type: 'containedImage',
        image: project.cover.poster,
      },
      {
        _key: 'cover-caption',
        _type: 'caption',
        text: 'Lorem ipsum dolor sit amet.',
        association: 'previous',
      },
      {
        _key: 'body-copy',
        _type: 'textNote',
        text: 'Consectetur adipiscing elit.',
      },
    ]);

    expect(split.heroCaptions.map((caption) => caption._key)).toEqual(['cover-caption']);
    expect(split.bodyBlocks.map((block) => block._key)).toEqual(['body-copy']);
  });
});

describe('project page length', () => {
  const image = (key: string) => ({
    _key: key, _type: 'containedImage', image: { src: `/${key}.webp`, width: 1200, height: 800, alt: key },
  }) as ContentBlockView;
  const grid = (key: string, count: number) => ({
    _key: key, _type: 'imageGrid',
    images: Array.from({ length: count }, (_, i) => ({ src: `/${key}-${i}.webp`, width: 800, height: 1000, alt: `${key} ${i}` })),
  }) as ContentBlockView;

  it('keeps at most six images or films after the hero, with their captions and text', () => {
    const blocks: ContentBlockView[] = [
      image('a'),
      { _key: 'a-caption', _type: 'caption', text: 'For a', association: 'previous' } as ContentBlockView,
      { _key: 'note', _type: 'textNote', text: 'Context.' } as ContentBlockView,
      grid('g', 3),
      image('b'),
      grid('h', 4),
      { _key: 'h-caption', _type: 'caption', text: 'For h', association: 'previous' } as ContentBlockView,
      image('c'),
      { _key: 'c-caption', _type: 'caption', text: 'For c', association: 'previous' } as ContentBlockView,
    ];
    const capped = capProjectMedia(blocks);
    expect(capped.map((block) => block._key)).toEqual(['a', 'a-caption', 'note', 'g', 'b', 'h', 'h-caption']);
    const trimmed = capped.find((block) => block._key === 'h') as Extract<ContentBlockView, { _type: 'imageGrid' }>;
    expect(trimmed.images).toHaveLength(1);
    const media = (list: ContentBlockView[]) => list.reduce((total, block) => total
      + (block._type === 'imageGrid' || block._type === 'imagePair' ? block.images.length : block._type === 'caption' || block._type === 'textNote' ? 0 : 1), 0);
    expect(media(capped)).toBe(6);
    const short = [image('x'), image('y')];
    expect(capProjectMedia(short)).toEqual(short);
  });
});

describe('hidden project pages', () => {
  it('keeps hidden projects out of every list and marks them noindex', () => {
    const [a, b, c] = getFixtureProjects();
    const hiddenSource = { ...b!, unlisted: true, featuredOnHome: true, seo: { metaTitle: 'Shared cut' } };
    const { listed, hidden } = splitHiddenProjects([a!, hiddenSource, c!]);
    expect(listed.map((project) => project.slug)).toEqual([a!.slug, c!.slug]);
    expect(hidden).toHaveLength(1);
    expect(hidden[0]).toMatchObject({ slug: b!.slug, featuredOnHome: false, seo: { metaTitle: 'Shared cut', noIndex: true } });
  });
});

describe('unlisted Vimeo links', () => {
  it('keeps the privacy hash from page and player URLs', () => {
    expect(parseApprovedWatchUrl('https://vimeo.com/1220485701/2a33428db4')).toMatchObject({ provider: 'vimeo', providerId: '1220485701', providerHash: '2a33428db4' });
    expect(parseApprovedWatchUrl('https://player.vimeo.com/video/1220485701?h=2a33428db4')).toMatchObject({ providerId: '1220485701', providerHash: '2a33428db4' });
    expect(parseApprovedWatchUrl('https://vimeo.com/572637913')).not.toHaveProperty('providerHash');
    expect(parseApprovedWatchUrl('https://vimeo.com/572637913/not-a-hash!')?.providerHash).toBeUndefined();
  });
});
