const incoming = new URLSearchParams(window.location.search);
const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
for (const link of document.querySelectorAll('a[data-attribution]')) {
  const target = new URL(link.href);
  for (const key of keys) {
    const value = incoming.get(key);
    if (value) target.searchParams.set(key, value);
  }
  link.href = target.href;
}
