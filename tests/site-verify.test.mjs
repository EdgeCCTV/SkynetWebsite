import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const PAGES = [
  '',
  'remote-video-monitoring',
  'alarm-verification',
  'virtual-guard-tours',
  'audio-intervention',
  'virtual-escorts',
  'remote-access-control',
  'construction-site-monitoring',
  'dealership-security-monitoring',
  'about',
];

const SITE = 'https://skynetmonitoring.com';
const EXPECTED_THEME_SCRIPT = `(function(){try{if(localStorage.getItem('skynet-theme')==='dark'){document.documentElement.setAttribute('data-theme','dark');var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content='dark';}}catch(e){}})();`;
const EXPECTED_THEME_HASH = crypto.createHash('sha256').update(EXPECTED_THEME_SCRIPT, 'utf8').digest('base64');

const htmlRel = (slug) => (slug ? path.join(slug, 'index.html') : 'index.html');
const readText = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

function extractFaqQuestionsFromHtml(html) {
  const sec = html.match(/<section[^>]*class="faq"[\s\S]*?<\/section>/i);
  if (!sec) return [];
  return [...sec[0].matchAll(/<div class="faq-item">\s*<h3>([\s\S]*?)<\/h3>/gi)].map((m) =>
    m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  );
}

function collectFaqQuestionsFromJsonLd(data, out = []) {
  if (!data || typeof data !== 'object') return out;
  if (Array.isArray(data)) {
    for (const item of data) collectFaqQuestionsFromJsonLd(item, out);
    return out;
  }
  if (data['@type'] === 'FAQPage' && Array.isArray(data.mainEntity)) {
    for (const q of data.mainEntity) {
      if (q && typeof q.name === 'string') out.push(q.name.replace(/\s+/g, ' ').trim());
    }
  }
  for (const val of Object.values(data)) collectFaqQuestionsFromJsonLd(val, out);
  return out;
}

test('sitemap.xml matches all 10 published HTML pages with valid lastmod', () => {
  const sitemap = readText('sitemap.xml');
  const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim()).sort();
  const expected = PAGES.map((slug) => `${SITE}/${slug}${slug ? '/' : ''}`).sort();
  assert.deepEqual(locs, expected);
  const lastmods = [...sitemap.matchAll(/<lastmod>(.*?)<\/lastmod>/g)].map((m) => m[1].trim());
  assert.equal(lastmods.length, PAGES.length);
  for (const lm of lastmods) assert.match(lm, /^\d{4}-\d{2}-\d{2}$/);
});

test('all 10 pages enforce strict CSP hash, inline cleanliness, tracking, and NAP invariants', () => {
  const vercel = JSON.parse(readText('vercel.json'));
  const globalHeaders = (vercel.headers || []).find((h) => h.source === '/(.*)');
  const csp = globalHeaders?.headers?.find((h) => h.key.toLowerCase() === 'content-security-policy')?.value || '';
  assert.ok(csp.includes(`'sha256-${EXPECTED_THEME_HASH}'`), 'vercel.json CSP missing theme script sha256');

  for (const slug of PAGES) {
    const rel = htmlRel(slug);
    const html = readText(rel);

    const inlineExec = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter((m) => {
      const attrs = m[1];
      return !/\bsrc\s*=/i.test(attrs) && !/type\s*=\s*["']application\/ld\+json["']/i.test(attrs);
    });
    assert.equal(inlineExec.length, 1, `${rel}: expected exactly 1 inline executable script`);
    assert.equal(inlineExec[0][2], EXPECTED_THEME_SCRIPT, `${rel}: inline theme script mismatch`);
    assert.ok(!/\sstyle\s*=/i.test(html), `${rel}: forbidden inline style= attribute`);
    assert.ok(!/\son[a-z]+\s*=/i.test(html), `${rel}: forbidden inline on*= attribute`);

    assert.ok(html.includes('G-JDWJHD9QR2'), `${rel}: missing GA4 G-JDWJHD9QR2`);
    assert.ok(html.includes('LVU407024'), `${rel}: missing license LVU407024`);
    assert.ok(html.includes('(678) 310-7570'), `${rel}: missing phone (678) 310-7570`);
    assert.ok(html.includes('2470 Windy Hill Road, Suite 300'), `${rel}: missing SOC address`);
    assert.ok(!/rb2b|LNKLDHEKEEOJ/i.test(html), `${rel}: forbidden RB2B reference`);
  }
});

test('all 10 pages have valid JSON-LD and visible FAQPage parity', () => {
  for (const slug of PAGES) {
    const rel = htmlRel(slug);
    const html = readText(rel);
    const ldBlocks = [...html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    assert.ok(ldBlocks.length >= 1, `${rel}: missing JSON-LD`);
    const ldQuestions = [];
    for (const b of ldBlocks) {
      const parsed = JSON.parse(b[1]);
      collectFaqQuestionsFromJsonLd(parsed, ldQuestions);
    }
    const visibleQuestions = extractFaqQuestionsFromHtml(html);
    assert.ok(visibleQuestions.length > 0, `${rel}: missing visible FAQ items`);
    assert.deepEqual(ldQuestions, visibleQuestions, `${rel}: FAQPage JSON-LD mismatch with visible FAQ`);
  }
});

test('all 10 HTML pages and llms.txt pass public-copy and AGENTS.md claims guards', () => {
  const forbiddenRx = new RegExp(
    [
      /\bnationwide\b/.source,
      /99\.9%/.source,
      /\b500\+/.source,
      /\b(?:a?lpr|anpr)s?\b/.source,
      /\blicen[cs]e[- ]plates?\b/.source,
      /\blicense zone\b/.source,
      /\bfacial[- ]recogni\w*/.source,
      /\bface[- ]recogni\w*/.source,
      /\bbiometric\s+(?:identity|identification|matching|profiling)/.source,
      /<30s|&lt;30s|under-30-second/.source,
      /\bwithin seconds\b|\binside seconds\b|\bin seconds\b/.source,
      /peace of mind|\bseamless(?:ly)?\b|\beffortlessly\b/.source,
      /\binstant alerts\b|\binstant audio\b|\bevery time\b/.source,
      /\bcompliant\b|\bcompliance\b/.source,
      /â€|âœ|âš|â˜|Ã©|Ã—|Â°/.source,
    ].join('|'),
    'i'
  );

  for (const rel of [...PAGES.map(htmlRel), 'llms.txt']) {
    const raw = readText(rel);
    const m = forbiddenRx.exec(raw);
    assert.equal(m, null, `${rel}: forbidden public-copy wording found: ${m?.[0]}`);
  }
});
