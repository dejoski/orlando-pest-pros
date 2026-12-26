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
  assert.match(form, /mountQuoteForm\(form\)/);
  assert.doesNotMatch(form, /novalidate/i);
  assert.match(read('src/lib/quote-form.mjs'), /Accept: "application\/json"/);
});

test('GitHub Pages: CNAME is the apex domain, no Vercel adapter or server routes', () => {
  assert.equal(read('public/CNAME').trim(), 'orlandopestcontrol.top');
  assert.doesNotMatch(read('astro.config.mjs'), /@astrojs\/vercel|adapter\s*:/);
  assert.equal(existsSync(new URL('../src/pages/api', import.meta.url)), false);
  assert.equal(existsSync(new URL('../vercel.json', import.meta.url)), false);
  assert.ok(existsSync(new URL('../.github/workflows/deploy-pages.yml', import.meta.url)));
});

test('contact links stay on preselected forms and fall back to the homepage elsewhere', () => {
  const forms = ['index', 'guides/[guide]', 'locations/[city]', 'locations/[city]/[service]', 'services/[service]'];
  for (const page of [...forms, '404', 'sitemap', 'thank-you']) {
    const source = read('src/pages/' + page + '.astro');
    assert.equal(source.includes('<QuoteForm'), forms.includes(page), page);
    assert.equal(source.includes('<BaseLayout hasQuote'), forms.includes(page), page);
    assert.doesNotMatch(source, /Call \{PHONE_DISPLAY\}/);
    if (forms.includes(page)) assert.doesNotMatch(source, /href=\{telLink\}/);
  }
  const layout = read('src/components/BaseLayout.astro');
  assert.match(layout, /hasQuote \? "#quote" : "\/#quote"/);
  for (const name of ['Header', 'Footer', 'StickyCallBar']) {
    assert.ok(layout.includes('<' + name + ' quoteHref={quoteHref}'));
    assert.match(read('src/components/' + name + '.astro'), /href=\{(?:HAS_PHONE \? telLink : )?quoteHref\}/);
  }
});
