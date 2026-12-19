import { campaigns, labels } from '../src/offers/content.mjs';

const registerUrl = 'https://portal.aurelixes.com/register';
const neutralImage = 'aurelix-offers.png';
export const offerAssets = [...new Set(['attribution.js', neutralImage, ...campaigns.map(({ image }) => image)])];

export const offerPages = Object.keys(labels).flatMap((locale) =>
  [null, ...campaigns].map((campaign) => {
    const zhPath = campaign ? `/offers/${campaign.slug}/` : '/offers/';
    const enPath = '/en' + zhPath;
    const routePath = locale === 'en' ? enPath : zhPath;
    return { locale, campaign, zhPath, enPath, routePath, src: routePath.slice(1) + 'index.html' };
  })
);

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function cards(rows, ordered = false) {
  const tag = ordered ? 'ol' : 'div';
  const item = ordered ? 'li' : 'div';
  return `<${tag} class="overview-grid offer-grid">${rows.map(([title, body]) =>
    `<${item} class="overview-item"><h3>${esc(title)}</h3><p class="overview-detail">${esc(body)}</p></${item}>`
  ).join('')}</${tag}>`;
}

function detail(campaign, locale, base) {
  const t = labels[locale];
  const c = campaign[locale];
  const active = campaign.status === 'active';
  const section = (id, heading, body) =>
    `<section class="offer-section" id="${id}"><h2>${esc(heading)}</h2>${body}</section>`;
  const button = (href, label) => `<a class="button button-primary" data-attribution href="${href}">${esc(label)}</a>`;
  const facts = `<dl class="offer-facts">${c.facts.map(([k,v]) =>
    `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  if (!active) return `<div class="container"><header class="page-header"><p class="offer-kicker">${t[campaign.status]}</p>
    <h1>${esc(c.name)}</h1><p class="page-lead">${t[campaign.status + 'Text']}</p>
    <div class="actions">${button(base + 'offers/', t.back)}</div></header>${section('details', t.details, '<p>' + esc(c.archive) + '</p>')}</div>`;
  return `<section class="hero offer-hero"><div class="container">
    <p class="offer-kicker">${c.eyebrow}</p><h1>${esc(c.headline)}</h1><p class="hero-lead">${esc(c.lead)}</p>
    <div class="actions">${button(registerUrl, c.claim)}<a class="button button-secondary" href="#why">${t.explore}</a></div>
    </div></section><div class="container">
    ${section('details', t.details, facts)}
    ${section('why', t.why, cards(t.values))}
    ${section('steps', t.steps, cards(c.steps, true))}
    ${section('faq', t.faq, c.faq.map(([q,a]) => `<article class="faq-item"><h3>${esc(q)}</h3><p class="faq-answer">${esc(a)}</p></article>`).join('') +
      `<div class="actions"><a class="inline-link" href="${base}clients/">${t.clients}</a><a class="inline-link" href="mailto:aurelixes@gmail.com">${t.contact}</a></div>`)}
    <section class="portal-cta"><div class="portal-cta-box"><h2>${esc(c.finalTitle)}</h2><p>${esc(c.finalLead)}</p>
    <div class="actions">${button(registerUrl, c.finalClaim)}</div></div></section>
    ${section('terms', t.terms, `<p>${esc(c.terms)}</p><a class="inline-link" href="${base}terms/">${t.serviceTerms}</a>`)}
    </div>`;
}

export function renderOfferPage({ locale, campaign, routePath, zhPath, enPath }, siteUrl) {
  const en = locale === 'en';
  const base = en ? '/en/' : '/';
  const t = labels[locale];
  const c = campaign?.[locale];
  const active = campaign?.status === 'active';
  const title = campaign ? (active ? c.title : `${c.name} | ${t[campaign.status]} | Aurelix`) : t.indexTitle;
  const description = campaign ? (active ? c.lead : t[campaign.status + 'Text']) : t.intro;
  const url = siteUrl + routePath;
  const image = siteUrl + '/offers/' + (active ? campaign.image : neutralImage);
  const crumbs = [[t.home, base], [t.offers, base + 'offers/']];
  if (campaign) crumbs.push([c.name, routePath]);
  const graph = [{
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: siteUrl + href })),
  }];
  if (active) graph.push({
    '@type': 'FAQPage', inLanguage: locale, publisher: { '@id': siteUrl + '/#organization' },
    mainEntity: c.faq.map(([name, answer]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text: answer } })),
  });
  const list = () => `<div class="container"><header class="page-header"><h1>${t.offers}</h1><p class="page-lead">${t.intro}</p></header>
    ${campaigns.map((entry) => `<article class="offer-section"><p class="offer-kicker">${t[entry.status]}</p>
    <h2>${esc(entry[locale].name)}</h2><p>${esc(entry.status === 'active' ? entry[locale].lead : t[entry.status + 'Text'])}</p>
    <a class="inline-link" data-attribution href="${base}offers/${entry.slug}/">${t.view}</a></article>`).join('')}</div>`;
  return `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
{{ROBOTS_META}} {{CANONICAL_TAG}} {{HREFLANG_TAGS}}
<meta property="og:type" content="website"><meta property="og:site_name" content="Aurelix">
<meta property="og:locale" content="${en ? 'en_US' : 'zh_CN'}"><meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${active ? 'Aurelix — ' + esc(c.name) : t.indexTitle}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${image}">
<link rel="icon" href="/brand/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/styles/marketing.css">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<','\\u003c')}</script>
<script defer src="/offers/attribution.js"></script></head><body class="offer-page">
<a class="skip-link" href="#main">${t.skip}</a>
<header class="site-header"><div class="container header-inner"><a href="${base}" aria-label="Aurelix"><img class="offer-logo" src="/brand/logo.svg" width="105" height="28" alt="Aurelix"></a>
<nav class="site-nav" aria-label="${t.navigation}"><a class="nav-link" data-attribution href="${base}offers/" ${campaign ? '' : 'aria-current="page"'}>${t.offers}</a>
<a class="nav-link" data-attribution href="${en ? zhPath : enPath}" lang="${en ? 'zh-CN' : 'en'}">${t.language}</a></nav></div></header>
<main id="main">${campaign ? detail(campaign, locale, base) : list()}</main>
<footer class="site-footer"><div class="container footer-inner"><a class="footer-meta" href="${base}">Aurelix</a><nav class="footer-nav">
<a href="${base}clients/">${t.clients}</a><a href="${base}terms/">${t.serviceTerms}</a><a href="${base}privacy/">${t.privacy}</a></nav></div></footer></body></html>`;
}
