import {describe, expect, it} from 'vitest';
import {auditPublishedSanity} from '../../src/lib/content/sanity-audit';

type AuditFixture = {
  singletonCounts: Record<string, number>;
  aboutPage: Record<string, string>;
  workPage: {gallery: Array<Record<string, unknown>>};
  workDocuments: Array<Record<string, unknown>>;
  publicWorkIds: string[];
};

function validSnapshot(): AuditFixture {
  const aboutPage = Object.fromEntries([
    'openingLabel',
    'openingHeadline',
    'openingNote',
    'windingHeadline',
    'orbitHeadline',
    'indexHeadline',
    'chaptersHeadline',
    'apertureHeadline',
    'fallbackLabel',
    'fallbackHeadline',
    'fallbackDescription',
    'closingLabel',
    'closingHeadline',
    'ctaLabel',
    'ctaDestination',
  ].map((field) => [field, `${field} value`]));

  return {
    singletonCounts: {
      siteSettings: 1,
      workPage: 1,
      aboutPage: 1,
      contactPage: 1,
      footerSettings: 1,
    },
    aboutPage,
    workPage: {
      gallery: [{
        _key: 'arc',
        assetId: 'asset.arc',
        assetType: 'mediaItem',
        assetKind: 'image',
        assetSlug: 'arc-cover',
        workId: 'work.arc',
        workSlug: 'arc',
        workType: 'work',
      }],
    },
    workDocuments: [{
      _id: 'work.arc',
      title: 'Arc',
      slug: 'arc',
      assets: [{
        _id: 'asset.arc',
        title: 'Arc cover',
        slug: 'arc-cover',
        kind: 'image',
        hasMedia: true,
        hasAccessibilityText: true,
      }],
    }],
    publicWorkIds: ['work.arc'],
  };
}

describe('published Sanity release audit', () => {
  it('accepts a current, internally consistent content graph', () => {
    expect(auditPublishedSanity(validSnapshot())).toEqual({
      errors: [],
      warnings: [],
      summary: {
        galleryPlacements: 1,
        galleryVideoPlacements: 0,
        publicWorks: 1,
        works: 1,
      },
    });
  });

  it('reports schema drift, legacy references, and silently filtered approved work', () => {
    const snapshot = validSnapshot();
    snapshot.aboutPage.openingHeadline = '';
    snapshot.workDocuments.push({
      _id: 'work.hidden',
      title: 'Hidden approved work',
      slug: 'hidden',
    });
    snapshot.workPage.gallery = [{
      _key: 'legacy',
      workId: undefined,
      workType: undefined,
      legacyProjectId: 'project.arc',
    }];

    const result = auditPublishedSanity(snapshot);
    expect(result.errors).toEqual(expect.arrayContaining([
      expect.stringContaining('openingHeadline'),
      expect.stringContaining('Hidden approved work'),
      expect.stringContaining('must reference a flat Asset document'),
    ]));
    expect(result.warnings).toEqual(expect.arrayContaining([
      expect.stringContaining('is in no Project and is not ready to show'),
    ]));
  });

  it('accepts a finished gallery Asset that is in no Project yet', () => {
    const snapshot = validSnapshot();
    const placement = snapshot.workPage.gallery[0];
    snapshot.workPage.gallery.push({
      ...placement,
      _key: 'loose',
      assetId: 'asset.loose',
      workId: undefined,
      workSlug: undefined,
      workType: undefined,
      looseAssetPublic: true,
    });

    const result = auditPublishedSanity(snapshot);
    expect(result.errors.join('\n')).not.toContain('loose');
    expect(result.warnings.join('\n')).not.toContain('loose');
  });

  it('accepts any front-gallery item editors choose in Sanity', () => {
    const snapshot = validSnapshot();
    snapshot.workPage.gallery[0]!.workSlug = 'fellow';

    expect(auditPublishedSanity(snapshot).errors.join(' ')).not.toMatch(/removed front-gallery item/u);
  });

  it('fails when public video assets exist but none are placed in the front gallery', () => {
    const snapshot = validSnapshot();
    snapshot.workDocuments[0]!.assets = [
      ...(snapshot.workDocuments[0]!.assets as Array<Record<string, unknown>>),
      {
        _id: 'asset.arc.video',
        title: 'Arc loop',
        slug: 'arc-loop',
        kind: 'video',
        hasMedia: true,
        hasAccessibilityText: true,
      },
    ];

    expect(auditPublishedSanity(snapshot).errors).toContain(
      'The Work-page gallery has zero video placements even though public video Assets exist (arc-loop).',
    );
  });
});
