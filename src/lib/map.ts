// "Open on the map" link for the public ticket page (pure, unit tested).

const GOOGLE_MAPS = /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)(\/|\?|$)/i;

/** A pasted Google Maps link is used as is; any other text is searched as a place name. */
export function mapHref(place: string | null | undefined): string | null {
  const v = place?.trim();
  if (!v) return null;
  return GOOGLE_MAPS.test(v) ? v : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v)}`;
}
