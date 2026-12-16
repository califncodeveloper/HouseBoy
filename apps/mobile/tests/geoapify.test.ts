import { toSuggestion, staticMapUrl } from '../src/services/geoapify';

describe('geoapify helpers', () => {
  it('maps a result to address fields and coordinates', () => {
    expect(
      toSuggestion({
        formatted: '12, Anna Nagar, Chennai, Tamil Nadu 600040',
        housenumber: '12',
        street: '2nd Avenue',
        suburb: 'Anna Nagar',
        city: 'Chennai',
        state: 'Tamil Nadu',
        postcode: '600040',
        lat: 13.085,
        lon: 80.21,
      })
    ).toEqual({
      label: '12, Anna Nagar, Chennai, Tamil Nadu 600040',
      addressLine1: '12, 2nd Avenue, Anna Nagar',
      city: 'Chennai',
      state: 'Tamil Nadu',
      postalCode: '600040',
      lat: 13.085,
      lon: 80.21,
    });
  });

  it('drops results without coordinates', () => {
    expect(toSuggestion({ formatted: 'Somewhere' })).toBeNull();
  });

  it('builds no map url without an API key', () => {
    expect(staticMapUrl(13.08, 80.21)).toBeNull();
  });
});
