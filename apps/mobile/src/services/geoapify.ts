const KEY = process.env.EXPO_PUBLIC_GEOAPIFY_KEY;

export const geoapifyEnabled = Boolean(KEY);

export interface PlaceSuggestion {
  label: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  lat: number;
  lon: number;
}

interface RawPlace {
  formatted?: string;
  housenumber?: string;
  street?: string;
  suburb?: string;
  district?: string;
  name?: string;
  city?: string;
  county?: string;
  state?: string;
  postcode?: string;
  lat?: number;
  lon?: number;
}

export function toSuggestion(p: RawPlace): PlaceSuggestion | null {
  if (typeof p.lat !== 'number' || typeof p.lon !== 'number') return null;
  const line1 = [p.housenumber, p.street ?? p.name, p.suburb ?? p.district].filter(Boolean).join(', ');
  return {
    label: p.formatted ?? line1,
    addressLine1: line1,
    city: p.city ?? p.county ?? '',
    state: p.state ?? '',
    postalCode: p.postcode ?? '',
    lat: p.lat,
    lon: p.lon,
  };
}

async function places(path: string, text: string, limit: number): Promise<PlaceSuggestion[]> {
  if (!KEY) return [];
  const url = `https://api.geoapify.com/v1/geocode/${path}?text=${encodeURIComponent(text)}&filter=countrycode:in&format=json&limit=${limit}&apiKey=${KEY}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const body = (await res.json()) as { results?: RawPlace[] };
  return (body.results ?? []).map(toSuggestion).filter((s): s is PlaceSuggestion => s !== null);
}

export const searchPlaces = (text: string) => places('autocomplete', text, 5);

export async function geocodeAddress(text: string): Promise<PlaceSuggestion | null> {
  return (await places('search', text, 1))[0] ?? null;
}

export function staticMapUrl(lat: number, lon: number, width = 640, height = 280): string | null {
  if (!KEY) return null;
  return (
    `https://maps.geoapify.com/v1/staticmap?style=osm-bright&width=${width}&height=${height}` +
    `&center=lonlat:${lon},${lat}&zoom=15&marker=lonlat:${lon},${lat};color:%231747a0;size:x-large&apiKey=${KEY}`
  );
}

/**
 * Map position for a booking address. Free-text lookups can land in the wrong city when a building
 * name is unknown, so a result is only trusted if its pincode matches; otherwise use the pincode's area.
 */
export async function geocodeForMap(
  fullText: string,
  area: { city: string; state: string; postalCode: string }
): Promise<PlaceSuggestion | null> {
  const exact = await geocodeAddress(fullText);
  if (exact && exact.postalCode === area.postalCode) return exact;
  return geocodeAddress(`${area.city}, ${area.state} ${area.postalCode}`);
}

export async function reverseGeocode(lat: number, lon: number): Promise<PlaceSuggestion | null> {
  if (!KEY) return null;
  const res = await fetch(`https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lon}&format=json&apiKey=${KEY}`);
  if (!res.ok) return null;
  const body = (await res.json()) as { results?: RawPlace[] };
  const first = body.results?.[0];
  return first ? toSuggestion({ ...first, lat, lon }) : null;
}

/** Leaflet page: the map pans under a fixed centre pin and reports where the pin points. */
export function mapPickerHtml(lat: number, lon: number): string {
  const tiles = `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${KEY}`;
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>html,body,#m{margin:0;height:100%}
#pin{position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-52px 0 0 -13px;z-index:1000;pointer-events:none}
#pin i{display:block;width:26px;height:26px;background:#1747a0;border:3px solid #fff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,.4)}</style></head>
<body><div id="m"></div><div id="pin"><i></i></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var post=function(o){window.ReactNativeWebView.postMessage(JSON.stringify(o))};
var map=L.map('m',{zoomControl:false}).setView([${lat},${lon}],17);
L.tileLayer(${JSON.stringify(tiles)},{maxZoom:19,attribution:'Powered by Geoapify | OpenStreetMap contributors'}).addTo(map);
var report=function(){var c=map.getCenter();post({type:'move',lat:c.lat,lon:c.lng})};
map.on('moveend',report);report();
window.goTo=function(a,o){map.setView([a,o],17)};
</script></body></html>`;
}
