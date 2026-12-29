import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('quote form posts to the OPP lead intake on pages.dev (no local /api, never the sod endpoint)', () => {
  const config = read('src/config.ts');
  assert.match(config, /LEAD_ENDPOINT = "https:\/\/orlando-pest-pros\.pages\.dev\/api\/quote"/);
  assert.doesNotMatch(config, /osceolasodsolutions\.top/);
  const form = read('src/components/QuoteForm.astro');
  assert.match(form, /action=\{LEAD_ENDPOINT\} method="POST"/);
  assert.doesNotMatch(form, /\/api\/quote/);
  for (const field of ['name="name"', 'name="phone"', 'name="service"', 'name="city"', 'name="message"', 'name="website"', 'name="form_started_at"', 'name="source_page"']) {
    assert.ok(form.includes(field), field);
  }
  assert.match(form, /Accept: "application\/json"/);
});

test('GitHub Pages: CNAME is the apex domain, no Vercel adapter or server routes', () => {
  assert.equal(read('public/CNAME').trim(), 'orlandopestcontrol.top');
  assert.doesNotMatch(read('astro.config.mjs'), /@astrojs\/vercel|adapter\s*:/);
  assert.equal(existsSync(new URL('../src/pages/api', import.meta.url)), false);
  assert.equal(existsSync(new URL('../vercel.json', import.meta.url)), false);
  assert.ok(existsSync(new URL('../.github/workflows/deploy-pages.yml', import.meta.url)));
});


test('WDO guide publishes scoped provider examples and only that section has source links', () => {
  const guides = JSON.parse(read('src/data/guides.json')).guides;
  const priced = guides.flatMap(g => g.sections.filter(s => s.sources?.length).map(s => ({ slug: g.slug, ...s })));
  assert.equal(priced.length, 1);
  const [section] = priced;
  assert.equal(section.slug, 'termite-inspection-cost-orlando');
  assert.deepEqual(section.sources.map(s => s.url), ['https://pestprousa.com/service-price', 'https://2020inspectionsolutions.com/pricing/']);
  const body = section.body.join(' ');
  assert.match(body, /December 26, 2026/);
  assert.match(body, /\$125 to \$200/);
  assert.match(body, /\$250 for a stand-alone WDO report or \$150 when added/);
  assert.match(body, /not the total home inspection price/);
  assert.match(body, /not a surveyed Orlando average/);
  assert.doesNotMatch(body, /July 2026|median/);
  const template = read('src/pages/guides/[guide].astro');
  assert.ok(template.includes('sec.sources?.length > 0'));
  assert.ok(template.includes('href={source.url}'));
  assert.ok(template.includes('{source.label}'));
});

test('images ship as responsive WebP variants; no JPEGs or unreferenced crew photos in public/', () => {
  const images = read('src/lib/images.ts');
  assert.match(images, /\.webp/);
  assert.doesNotMatch(images, /\.jpg/);
  for (const page of ['src/pages/index.astro', 'src/pages/locations/[city].astro', 'src/pages/services/[service].astro', 'src/pages/locations/[city]/[service].astro']) {
    const src = read(page);
    assert.doesNotMatch(src, /\.jpg/, page);
    assert.match(src, /srcset=/, page);
  }
  for (const gone of ['public/images/hero.jpg', 'public/images/crew-1.jpg', 'public/images/crew-2.jpg', 'public/images/crew-3.jpg']) {
    assert.equal(existsSync(new URL('../' + gone, import.meta.url)), false, gone);
  }
  for (const kept of ['public/images/hero-640.webp', 'public/images/hero-1600.webp', 'public/images/service-termite-control-960.webp', 'public/images/technician-trust-768.webp']) {
    assert.ok(existsSync(new URL('../' + kept, import.meta.url)), kept);
  }
});

test('hub index pages exist for /locations/, /services/ and /guides/ with CollectionPage schema', () => {
  for (const hub of ['locations', 'services', 'guides']) {
    const src = read(`src/pages/${hub}/index.astro`);
    assert.match(src, /collectionPageSchema/, hub);
    assert.match(src, /breadcrumbSchema/, hub);
    assert.ok(src.includes(`canonical = \`\${SITE_URL}/${hub}/\``), hub);
    assert.doesNotMatch(src, /noindex/, hub);
  }
  // Child breadcrumbs point at the hubs, not homepage anchors or the sitemap.
  assert.match(read('src/pages/locations/[city].astro'), /url: "\/locations\/"/);
  assert.match(read('src/pages/services/[service].astro'), /url: "\/services\/"/);
  assert.match(read('src/pages/guides/[guide].astro'), /url: "\/guides\/"/);
});

test('404 page has no canonical (it must not point at a URL that 404s)', () => {
  const src = read('src/pages/404.astro');
  assert.doesNotMatch(src, /canonical/);
  assert.match(src, /noindex=\{true\}/);
  const layout = read('src/components/BaseLayout.astro');
  assert.match(layout, /canonical\?: string/);
  assert.match(layout, /\{canonical && <link rel="canonical"/);
});

test('guides carry Article schema with real publish/modified dates', () => {
  const guides = JSON.parse(read('src/data/guides.json')).guides;
  assert.equal(guides.length, 2);
  for (const g of guides) {
    assert.match(g.datePublished, /^\d{4}-\d{2}-\d{2}$/, g.slug);
    assert.match(g.dateModified, /^\d{4}-\d{2}-\d{2}$/, g.slug);
    assert.ok(g.dateModified >= g.datePublished, g.slug);
  }
  const template = read('src/pages/guides/[guide].astro');
  assert.match(template, /articleSchema\(/);
  assert.match(template, /ogType="article"/);
  assert.match(read('src/lib/schema.ts'), /"@type": "Article"/);
});
