import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildSite } from './build.mjs';
import { handlePreviewRequest } from './preview.mjs';

async function requestRoute(rootDir, url, options = {}) {
  let status = 200;
  let headers = {};
  let body = Buffer.alloc(0);
  const response = {
    writeHead(code, nextHeaders = {}) {
      status = code;
      headers = Object.fromEntries(Object.entries(nextHeaders).map(([key, value]) => [key.toLowerCase(), value]));
    },
    end(chunk) {
      if (chunk !== undefined) {
        body = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      }
    },
  };
  await handlePreviewRequest({ rootDir, ...options }, { method: options.method ?? 'GET', url }, response);
  return { status, headers, text: body.toString('utf8') };
}

test('production build serves bilingual pages, hreflang, robots.txt, sitemap.xml and strict 404s', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'aurelix-marketing-prod-'));
  try {
    await buildSite({ outputDir: tempDir, siteUrl: 'https://aurelixes.com', indexable: true });

    const home = await requestRoute(tempDir, '/');
    assert.equal(home.status, 200);
    assert.match(home.headers['content-type'] ?? '', /^text\/html/i);
    assert.match(home.text, /<html lang="zh-CN">/);
    assert.match(home.text, /<h1>基于 Xray-core 的多协议节点订阅<\/h1>/);
    assert.match(home.text, /支持 VLESS、VMess 和 Trojan，提供共享 IP 与独立 IP 套餐。/);
    assert.match(home.text, /Clash Verge Rev、Shadowrocket、Surge、Happ、v2rayN/);
    assert.match(home.text, /超额不自动扣费/);
    assert.match(home.text, /我们信赖你会负责任地使用代理服务/);
    assert.match(home.text, /<link rel="canonical" href="https:\/\/aurelixes\.com\/" \/>/);
    assert.match(home.text, /<link rel="alternate" hreflang="en" href="https:\/\/aurelixes\.com\/en\/" \/>/);
    assert.doesNotMatch(home.text, /noindex/i);
    assert.match(home.text, /href="\/billing\/"/);
    assert.match(home.text, /href="\/en\/"/);
    assert.match(home.text, /href="https:\/\/portal\.aurelixes\.com\/\?utm_source=marketing"/);
    const homeLdMatch = home.text.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(homeLdMatch, 'Expected JSON-LD script on zh home page');
    const homeLd = JSON.parse(homeLdMatch[1]);
    assert.equal(homeLd['@graph'][0]['@type'], 'Organization');
    assert.equal(homeLd['@graph'][0].name, 'Aurelix');
    assert.ok(homeLd['@graph'][0].alternateName.includes('Aurelixes'));
    assert.ok(homeLd['@graph'][0].sameAs.includes('https://github.com/Aurelixes-org'));
    assert.equal(homeLd['@graph'][1]['@type'], 'WebSite');
    assert.equal(homeLd['@graph'][1].alternateName, 'Aurelixes');
    assert.equal(homeLd['@graph'][1].url, 'https://aurelixes.com/');

    const enHome = await requestRoute(tempDir, '/en/');
    assert.equal(enHome.status, 200);
    assert.match(enHome.text, /<html lang="en">/);
    assert.match(enHome.text, /<h1>Xray-powered proxy subscriptions<\/h1>/);
    assert.match(enHome.text, /Connect via VLESS, VMess, or Trojan with a shared or dedicated IP plan\./);
    assert.match(enHome.text, /Clash Verge Rev, Shadowrocket, Surge, Happ, v2rayN, and v2rayNG/);
    assert.match(enHome.text, /no automatic overage charges/i);
    assert.match(enHome.text, /We rely on you to use the proxy service responsibly\./);
    assert.match(enHome.text, /<link rel="canonical" href="https:\/\/aurelixes\.com\/en\/" \/>/);
    assert.match(enHome.text, /<link rel="alternate" hreflang="zh-CN" href="https:\/\/aurelixes\.com\/" \/>/);
    assert.doesNotMatch(enHome.text, /noindex/i);
    const enHomeLdMatch = enHome.text.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(enHomeLdMatch, 'Expected JSON-LD script on en home page');
    const enHomeLd = JSON.parse(enHomeLdMatch[1]);
    assert.equal(enHomeLd['@graph'][0].url, 'https://aurelixes.com/');
    assert.ok(enHomeLd['@graph'][0].sameAs.includes('https://github.com/Aurelixes-org'));
    assert.equal(enHomeLd['@graph'][1].alternateName, 'Aurelixes');

    const clients = await requestRoute(tempDir, '/clients/');
    assert.equal(clients.status, 200);
    assert.match(clients.text, /<h1>支持客户端与协议<\/h1>/);
    assert.match(clients.text, /<link rel="canonical" href="https:\/\/aurelixes\.com\/clients\/" \/>/);
    assert.match(clients.text, /<link rel="alternate" hreflang="en" href="https:\/\/aurelixes\.com\/en\/clients\/" \/>/);
    assert.match(clients.text, /Clash Verge Rev/);
    assert.match(clients.text, /Shadowrocket/);

    const enClients = await requestRoute(tempDir, '/en/clients/');
    assert.equal(enClients.status, 200);
    assert.match(enClients.text, /<h1>Supported Clients &amp; Protocols<\/h1>/);
    assert.match(enClients.text, /<link rel="canonical" href="https:\/\/aurelixes\.com\/en\/clients\/" \/>/);
    assert.match(enClients.text, /<link rel="alternate" hreflang="zh-CN" href="https:\/\/aurelixes\.com\/clients\/" \/>/);
    assert.match(enClients.text, /Clash Verge Rev/);
    assert.match(enClients.text, /Shadowrocket/);

    const billing = await requestRoute(tempDir, '/billing/');
    assert.equal(billing.status, 200);
    assert.match(billing.text, /<h1>计费说明<\/h1>/);
    assert.match(billing.text, /<link rel="canonical" href="https:\/\/aurelixes\.com\/billing\/" \/>/);
    assert.match(billing.text, /会不会自动续费/);
    assert.match(billing.text, /订阅模式会自动续费，一次性付款不会自动续费/);
    assert.match(billing.text, /会不会超额扣费/);

    const enBilling = await requestRoute(tempDir, '/en/billing/');
    assert.equal(enBilling.status, 200);
    assert.match(enBilling.text, /<h1>Billing Rules<\/h1>/);
    assert.match(enBilling.text, /<link rel="canonical" href="https:\/\/aurelixes\.com\/en\/billing\/" \/>/);
    assert.match(enBilling.text, /Does my plan auto-renew\?/);
    assert.match(enBilling.text, /subscription plans renew automatically, while one-time payments do not/);
    assert.match(enBilling.text, /Will I be charged overage fees\?/);

    const terms = await requestRoute(tempDir, '/terms/');
    assert.equal(terms.status, 200);
    assert.match(terms.text, /<h1>服务条款<\/h1>/);
    assert.match(terms.text, /aurelixes@gmail\.com/);
    assert.match(terms.text, /首次购买后 3 天内/);
    assert.match(terms.text, /续费订单不支持退款/);

    const enTerms = await requestRoute(tempDir, '/en/terms/');
    assert.equal(enTerms.status, 200);
    assert.match(enTerms.text, /<h1>Terms of Service<\/h1>/);
    assert.match(enTerms.text, /aurelixes@gmail\.com/);
    assert.match(enTerms.text, /within 3 days of your first purchase/);
    assert.match(enTerms.text, /renewal payments are non-refundable/);

    const privacy = await requestRoute(tempDir, '/privacy/');
    assert.equal(privacy.status, 200);
    assert.match(privacy.text, /<h1>隐私政策<\/h1>/);
    assert.match(privacy.text, /aurelixes@gmail\.com/);

    const enPrivacy = await requestRoute(tempDir, '/en/privacy/');
    assert.equal(enPrivacy.status, 200);
    assert.match(enPrivacy.text, /<h1>Privacy Policy<\/h1>/);
    assert.match(enPrivacy.text, /aurelixes@gmail\.com/);

    for (const [fromPath, toPath] of [
      ['/clients', '/clients/'],
      ['/billing', '/billing/'],
      ['/terms', '/terms/'],
      ['/privacy', '/privacy/'],
      ['/en', '/en/'],
      ['/en/clients', '/en/clients/'],
      ['/en/billing', '/en/billing/'],
      ['/en/terms', '/en/terms/'],
      ['/en/privacy', '/en/privacy/'],
    ]) {
      const redirected = await requestRoute(tempDir, fromPath);
      assert.equal(redirected.status, 301);
      assert.equal(redirected.headers.location, toPath);
    }

    const robots = await requestRoute(tempDir, '/robots.txt');
    assert.equal(robots.status, 200);
    assert.match(robots.headers['content-type'] ?? '', /^text\/plain/i);
    assert.match(robots.text, /Allow: \//);
    assert.match(robots.text, /Sitemap: https:\/\/aurelixes\.com\/sitemap\.xml/);

    const sitemap = await requestRoute(tempDir, '/sitemap.xml');
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers['content-type'] ?? '', /^application\/xml/i);
    for (const loc of [
      'https://aurelixes.com/',
      'https://aurelixes.com/clients/',
      'https://aurelixes.com/billing/',
      'https://aurelixes.com/terms/',
      'https://aurelixes.com/privacy/',
      'https://aurelixes.com/en/',
      'https://aurelixes.com/en/clients/',
      'https://aurelixes.com/en/billing/',
      'https://aurelixes.com/en/terms/',
      'https://aurelixes.com/en/privacy/',
    ]) {
      assert.ok(sitemap.text.includes(`<loc>${loc}</loc>`), `Expected sitemap to include ${loc}`);
    }
    assert.doesNotMatch(sitemap.text, /portal\.aurelixes\.com|login|admin|\/sub\//i);

    const missing = await requestRoute(tempDir, '/definitely-missing-page-98765');
    assert.equal(missing.status, 404);
    assert.match(missing.text, /页面不存在/);
    assert.doesNotMatch(missing.text, /基于 Xray-core 的多协议节点订阅/);

    const traversal = await requestRoute(tempDir, '/../package.json');
    assert.equal(traversal.status, 404);

    await assert.rejects(readFile(path.join(tempDir, '_headers'), 'utf8'));
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('preview build isolates noindex from production build', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'aurelix-marketing-preview-'));
  try {
    await buildSite({ outputDir: tempDir, siteUrl: 'https://aurelixes.com', indexable: false });
    const homeHtml = await readFile(path.join(tempDir, 'index.html'), 'utf8');
    const enHomeHtml = await readFile(path.join(tempDir, 'en', 'index.html'), 'utf8');
    const robotsTxt = await readFile(path.join(tempDir, 'robots.txt'), 'utf8');
    const cfHeaders = await readFile(path.join(tempDir, '_headers'), 'utf8');
    assert.match(homeHtml, /<meta name="robots" content="noindex, nofollow" \/>/);
    assert.match(enHomeHtml, /<meta name="robots" content="noindex, nofollow" \/>/);
    assert.match(robotsTxt, /Disallow: \//);
    assert.match(cfHeaders, /X-Robots-Tag: noindex, nofollow/);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('offers are bilingual, crawlable, shareable and preserve query strings on redirects', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'aurelix-offers-'));
  try {
    await buildSite({ outputDir: tempDir });
    const sitemap = await requestRoute(tempDir, '/sitemap.xml');
    for (const base of ['/', '/en/']) {
      for (const route of [base + 'offers/', base + 'offers/6-months-free/']) {
        const canonical = 'https://aurelixes.com' + route;
        const response = await requestRoute(tempDir, route);
        assert.equal(response.status, 200);
        assert.ok(response.text.includes(`rel="canonical" href="${canonical}"`));
        assert.ok(sitemap.text.includes(`<loc>${canonical}</loc>`));
        assert.equal(response.text.match(/<h1>/g)?.length, 1);
        for (const key of ['image', 'url', 'type', 'site_name', 'title', 'description']) {
          assert.ok(response.text.includes(`property="og:${key}"`));
        }
        const query = '?utm_source=telegram&utm_content=test%20post';
        for (const alias of [route.slice(0, -1), route + 'index.html']) {
          assert.equal((await requestRoute(tempDir, alias + query)).headers.location, route + query);
        }
        const imageUrl = response.text.match(/property="og:image" content="([^"]+)"/)[1];
        const image = await readFile(path.join(tempDir, new URL(imageUrl).pathname));
        assert.equal(image.readUInt32BE(16), 1200);
        assert.equal(image.readUInt32BE(20), 630);
        if (route.includes('6-months-free')) {
          const graph = JSON.parse(response.text.match(/type="application\/ld\+json">([^<]+)</)[1])['@graph'];
          const questions = graph.find((entry) => entry['@type'] === 'FAQPage').mainEntity;
          assert.equal(questions.length, 10);
          assert.match(response.text, /30 GB/);
          assert.match(response.text, /100/);
          assert.match(response.text, /2027 年 1 月 14 日|January 14, 2027/);
          assert.match(response.text, /全地区可用|All Aurelix service regions/);
          assert.equal(response.text.match(/href="https:\/\/portal\.aurelixes\.com\/register"/g).length, 2);
        }
      }
    }
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('inactive campaigns keep the detail page without claim links or promotional social images', async () => {
  const { offerPages, renderOfferPage } = await import('./offers.mjs');
  for (const page of offerPages.filter((page) => page.campaign)) {
    for (const status of ['expired', 'upcoming']) {
      const html = renderOfferPage({ ...page, campaign: { ...page.campaign, status } }, 'https://aurelixes.com');
      assert.doesNotMatch(html, /portal\.aurelixes\.com\/register|6-months-free\.png|"FAQPage"/);
      assert.match(html, /aurelix-offers\.png/);
      assert.ok(html.includes(page.campaign[page.locale].name));
    }
  }
});
