import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(appRoot, 'src');
const distDir = path.join(appRoot, 'dist');
const brandDir = path.join(srcDir, 'brand');

const DEFAULT_SITE_URL = 'https://aurelixes.com';
const PUBLIC_PAGES = [
  { src: 'index.html', routePath: '/', zhPath: '/', enPath: '/en/' },
  { src: 'clients/index.html', routePath: '/clients/', zhPath: '/clients/', enPath: '/en/clients/' },
  { src: 'billing/index.html', routePath: '/billing/', zhPath: '/billing/', enPath: '/en/billing/' },
  { src: 'terms/index.html', routePath: '/terms/', zhPath: '/terms/', enPath: '/en/terms/' },
  { src: 'privacy/index.html', routePath: '/privacy/', zhPath: '/privacy/', enPath: '/en/privacy/' },
  { src: 'en/index.html', routePath: '/en/', zhPath: '/', enPath: '/en/' },
  { src: 'en/clients/index.html', routePath: '/en/clients/', zhPath: '/clients/', enPath: '/en/clients/' },
  { src: 'en/billing/index.html', routePath: '/en/billing/', zhPath: '/billing/', enPath: '/en/billing/' },
  { src: 'en/terms/index.html', routePath: '/en/terms/', zhPath: '/terms/', enPath: '/en/terms/' },
  { src: 'en/privacy/index.html', routePath: '/en/privacy/', zhPath: '/privacy/', enPath: '/en/privacy/' },
];
const BRAND_FILES = ['logo.svg', 'mark.svg', 'icon.svg', 'icon-32.png', 'icon-180.png'];

export function normalizeSiteUrl(rawUrl) {
  const value = (rawUrl || DEFAULT_SITE_URL).trim();
  const parsed = new URL(value);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported MARKETING_SITE_URL protocol: ${parsed.protocol}`);
  }
  return parsed.origin;
}

export function isIndexableFlag(rawValue) {
  if (rawValue === undefined || rawValue === '') return true;
  const normalized = rawValue.trim().toLowerCase();
  if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
  throw new Error(`Invalid MARKETING_INDEXABLE value: ${rawValue}`);
}

export function renderRobotsTxt({ siteUrl, indexable }) {
  if (!indexable) {
    return 'User-agent: *\nDisallow: /\n';
  }
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
}

export function renderCloudflareHeaders({ indexable }) {
  if (indexable) return null;
  return '/*\n  X-Robots-Tag: noindex, nofollow\n';
}

export function renderSitemapXml({ siteUrl }) {
  const entries = PUBLIC_PAGES.map(
    ({ routePath }) => `  <url>\n    <loc>${siteUrl}${routePath}</loc>\n  </url>`
  ).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

function renderHtml(template, { siteUrl, routePath, zhPath, enPath, indexable, isErrorPage = false }) {
  const canonicalUrl = `${siteUrl}${routePath}`;
  const robotsMeta = isErrorPage || !indexable
    ? '<meta name="robots" content="noindex, nofollow" />'
    : '<meta name="robots" content="index, follow" />';
  const canonicalTag = isErrorPage
    ? ''
    : `<link rel="canonical" href="${canonicalUrl}" />`;
  const hreflangTags = isErrorPage || !zhPath || !enPath
    ? ''
    : [
        `<link rel="alternate" hreflang="zh-CN" href="${siteUrl}${zhPath}" />`,
        `<link rel="alternate" hreflang="en" href="${siteUrl}${enPath}" />`,
        `<link rel="alternate" hreflang="x-default" href="${siteUrl}${zhPath}" />`,
      ].join('\n    ');

  return template
    .replaceAll('{{ROBOTS_META}}', robotsMeta)
    .replaceAll('{{CANONICAL_TAG}}', canonicalTag)
    .replaceAll('{{HREFLANG_TAGS}}', hreflangTags)
    .replaceAll('{{SITE_URL}}', siteUrl);
}

export async function buildSite(options = {}) {
  const siteUrl = normalizeSiteUrl(options.siteUrl ?? process.env.MARKETING_SITE_URL);
  const indexable = options.indexable ?? isIndexableFlag(process.env.MARKETING_INDEXABLE);
  const outputDir = options.outputDir ?? distDir;

  await rm(outputDir, { recursive: true, force: true });
  await Promise.all([
    mkdir(path.join(outputDir, 'clients'), { recursive: true }),
    mkdir(path.join(outputDir, 'billing'), { recursive: true }),
    mkdir(path.join(outputDir, 'terms'), { recursive: true }),
    mkdir(path.join(outputDir, 'privacy'), { recursive: true }),
    mkdir(path.join(outputDir, 'en', 'clients'), { recursive: true }),
    mkdir(path.join(outputDir, 'en', 'billing'), { recursive: true }),
    mkdir(path.join(outputDir, 'en', 'terms'), { recursive: true }),
    mkdir(path.join(outputDir, 'en', 'privacy'), { recursive: true }),
    mkdir(path.join(outputDir, 'styles'), { recursive: true }),
    mkdir(path.join(outputDir, 'brand'), { recursive: true }),
  ]);

  const [pageTemplates, notFoundTemplate] = await Promise.all([
    Promise.all(PUBLIC_PAGES.map((page) => readFile(path.join(srcDir, page.src), 'utf8'))),
    readFile(path.join(srcDir, '404.html'), 'utf8'),
  ]);

  const cfHeaders = renderCloudflareHeaders({ indexable });

  await Promise.all([
    ...PUBLIC_PAGES.map((page, index) => writeFile(
      path.join(outputDir, page.src),
      renderHtml(pageTemplates[index], {
        siteUrl,
        routePath: page.routePath,
        zhPath: page.zhPath,
        enPath: page.enPath,
        indexable,
      }),
      'utf8'
    )),
    writeFile(
      path.join(outputDir, '404.html'),
      renderHtml(notFoundTemplate, { siteUrl, routePath: '/404.html', indexable, isErrorPage: true }),
      'utf8'
    ),
    writeFile(path.join(outputDir, 'robots.txt'), renderRobotsTxt({ siteUrl, indexable }), 'utf8'),
    writeFile(path.join(outputDir, 'sitemap.xml'), renderSitemapXml({ siteUrl }), 'utf8'),
    ...(cfHeaders ? [writeFile(path.join(outputDir, '_headers'), cfHeaders, 'utf8')] : []),
    cp(path.join(srcDir, 'styles', 'marketing.css'), path.join(outputDir, 'styles', 'marketing.css')),
    ...BRAND_FILES.map((fileName) => cp(path.join(brandDir, fileName), path.join(outputDir, 'brand', fileName))),
  ]);

  return { outputDir, siteUrl, indexable };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await buildSite();
  const mode = result.indexable ? 'production (indexable)' : 'preview (noindex)';
  console.log(`Built @aurelix/marketing -> ${result.outputDir} [${mode}, ${result.siteUrl}]`);
}
