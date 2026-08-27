type LocationIdentity = {
  slug: string;
  latitude?: number;
  longitude?: number;
};

export function locationSuggestionKey(location: LocationIdentity, index: number) {
  return `${location.slug}-${location.latitude ?? "na"}-${location.longitude ?? "na"}-${index}`;
}

export function locationOptionKey(location: LocationIdentity, index: number) {
  return `${location.slug}-${index}`;
}
