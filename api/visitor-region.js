export const config = { runtime: 'edge' };

const headers = {
  'Cache-Control': 'private, no-store',
  'Cross-Origin-Resource-Policy': 'same-origin'
};

function coordinate(value, limit) {
  if (!value || !/^-?\d+(?:\.\d+)?$/.test(value)) return null;
  const number = Number(value);
  return Math.abs(number) <= limit ? number : null;
}

// Apply the existing 25 km hint radius before reducing the point to the
// same whole-degree grid the visitor globe uses to group visits.
function nearCairo(lat, lng) {
  const rad = Math.PI / 180;
  const a = Math.sin((lat - 30.0444) * rad / 2) ** 2 +
    Math.cos(lat * rad) * Math.cos(30.0444 * rad) * Math.sin((lng - 31.2357) * rad / 2) ** 2;
  return a <= Math.sin(25 / (2 * 6371)) ** 2;
}

export default function handler(request) {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET' } });
  // Vercel already supplies approximate city data. Never forward an IP,
  // request GPS access, or expose the original coordinates.
  const get = name => request.headers.get('x-vercel-ip-' + name);
  const lat = coordinate(get('latitude'), 90);
  const lng = coordinate(get('longitude'), 180);
  const region = { nearby: false };
  const code = get('country');
  if (/^[A-Z]{2}$/.test(code)) {
    region.country = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' }).of(code);
  }
  try {
    const city = decodeURIComponent(get('city') || '').trim();
    if (city && city.length <= 100 && !/[<>\x00-\x1f]/.test(city)) region.city = city;
  } catch { /* An absent or malformed city should not break the globe. */ }
  if (lat !== null && lng !== null) {
    region.nearby = nearCairo(lat, lng);
    region.lat = Math.round(lat);
    region.lng = Math.round(lng);
  }
  return Response.json(region, { headers });
}
