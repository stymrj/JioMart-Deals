// Temporary: shows what JioMart answers from a GitHub runner. Publishes nothing.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';
const B = 'https://www.jiomart.com';
async function get(name, url, headers = {}) {
  const t = Date.now();
  try {
    const r = await fetch(url, { headers: { accept: 'application/json, text/plain, */*', 'user-agent': UA, 'x-currency-code': 'INR', ...headers }, signal: AbortSignal.timeout(15000) });
    const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch (e) { /* not JSON */ }
    console.log(`\n## ${name}: HTTP ${r.status} ${r.headers.get('content-type')} server=${r.headers.get('server')} ${text.length}b ${Date.now() - t}ms`);
    const items = j && (j.items || (j.data && j.data.items));
    console.log(j ? `keys=${Object.keys(j)} items=${Array.isArray(items) ? items.length : '-'} page=${JSON.stringify(j.page || null)}` : text.replace(/\s+/g, ' ').slice(0, 500));
    if (Array.isArray(items) && items[0]) console.log('first:', JSON.stringify(items[0]).slice(0, 900));
    else if (j) console.log(text.slice(0, 700));
    return j;
  } catch (e) { console.log(`\n## ${name}: ${e.message} ${(e.cause && e.cause.code) || ''} ${Date.now() - t}ms`); }
}
(async () => {
  const pin = await get('pincode', B + '/api/service/application/logistics/v1.0/pincode/560045');
  const d = (pin && pin.data && pin.data[0]) || {}, c = (d.lat_long && d.lat_long.coordinates) || [];
  const par = t => ((d.parents || []).find(p => p.sub_type === t) || {}).name || '';
  const detail = JSON.stringify({ country: par('country') || 'INDIA', country_iso_code: 'IN', city: par('city'), pincode: '560045', state: par('state') });
  const geo = { latitude: String(c[1] || ''), longitude: String(c[0] || '') };
  const prom = await get('delivery-promise', B + '/api/service/application/logistics/v1.0/delivery-promise', { 'x-geolocation': JSON.stringify(geo), 'x-location-detail': detail });
  const stores = (prom && prom.query_params && prom.query_params.store_ids) || [];
  console.log('stores', stores.length, 'geo', JSON.stringify(geo), detail);
  const h = { 'x-geolocation': JSON.stringify({ ...geo, polygon_ids: [] }), 'x-location-detail': detail };
  const v = f => B + '/ext/vertex/application/api/v1.0/products?f=' + encodeURIComponent(f) + '&page_size=50&sort_on=discount_dsc&page_no=1&page_type=number';
  const st = stores.length ? 'journey:quickcommerce:::store_ids:' + stores.slice(0, 10).join('||') + ':::' : '';
  await get('vertex as the bot asks', v('department:groceries:::' + st + 'l1_category:cooking-essentials'), h);
  await get('vertex without stores', v('department:groceries:::l1_category:cooking-essentials'), h);
  await get('catalog endpoint', B + '/api/service/application/catalog/v1.0/products/?page_size=40&sort_on=discount_dsc&page_no=1&f=' + encodeURIComponent('l1_category:cooking-essentials'), { 'x-location-detail': detail });
  await get('home page', B + '/', { accept: 'text/html' });
})();
