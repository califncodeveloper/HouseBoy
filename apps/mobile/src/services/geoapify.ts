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
