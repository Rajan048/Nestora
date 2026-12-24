/**
 * Location helpers shared by listing create/update, backfill, and views.
 * - Derives location/city/country from a combined address (or Nominatim details)
 *   without overwriting valid data.
 * - Formats a consistent, deduplicated location label for listing cards.
 */
const NOMINATIM_HEADERS = {
  "User-Agent": "Nestora-App/1.0 (admin@nestora.com)",
};

function cleanText(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed || /^(undefined|null|none)$/i.test(trimmed)) return "";
  return trimmed;
}

function isValidCoordinates(lat, lon) {
  const latitude = Number(lat);
  const longitude = Number(lon);
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * Best-effort local parse of a combined address like:
 * "Muzaffarnagar, Uttar Pradesh, 251001, India" or "New York City, United States".
 */
function parseAddressParts(address) {
  const parts = String(address || "")
    .split(",")
    .map(cleanText)
    .filter(Boolean)
    .filter((part) => !/^\d{3,10}(-\d{3,10})?$/.test(part)); // drop postal codes

  if (parts.length === 0) return { locality: "", country: "" };

  // Skip trailing 2-letter state codes (e.g. "NY") when a country follows or precedes.
  const meaningful = parts.filter((part) => !/^[A-Za-z]{2}$/.test(part));
  const usable = meaningful.length > 0 ? meaningful : parts;

  const country = usable.length > 1 ? usable[usable.length - 1] : "";
  const locality = usable[0] || "";
  return { locality, country };
}

/**
 * Extract city/locality and country from a Nominatim search or reverse response.
 */
function extractLocationFromGeocode(data) {
  const address = (data && data.address) || {};
  const locality = cleanText(
    address.city ||
      address.town ||
      address.village ||
      address.hamlet ||
      address.municipality ||
      address.suburb ||
      address.county ||
      address.state_district ||
      address.state
  );
  const country = cleanText(address.country);
  const fallback = parseAddressParts(data && data.display_name);

  return {
    locality: locality || fallback.locality,
    country: country || fallback.country,
  };
}

async function fetchNominatim(url) {
  try {
    const response = await fetch(url, {
      headers: NOMINATIM_HEADERS,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data && !Array.isArray(data) ? data : Array.isArray(data) ? data[0] : null;
  } catch (err) {
    console.error("Location lookup failed:", err.message);
    return null;
  }
}

async function lookupAddressDetails(address) {
  if (!cleanText(address)) return null;
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&accept-language=en&q=${encodeURIComponent(
    cleanText(address)
  )}`;
  return fetchNominatim(url);
}

async function reverseGeocodeDetails(lat, lon) {
  if (!isValidCoordinates(lat, lon)) return null;
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
    lat
  )}&lon=${encodeURIComponent(lon)}&addressdetails=1&accept-language=en`;
  return fetchNominatim(url);
}

/**
 * Derive locality + country for an address, enriching with Nominatim when available.
 * Always falls back to local parsing, so creation never fails due to network issues.
 */
async function deriveLocation(address, coords = {}) {
  const parsed = parseAddressParts(address);
  const addressParts = String(address || "")
    .split(",")
    .map(cleanText)
    .filter(Boolean);

  let details = null;
  if (addressParts.length >= 3 || !parsed.country) {
    details = await lookupAddressDetails(address);
  }
  if (!details && isValidCoordinates(coords.lat, coords.lon)) {
    details = await reverseGeocodeDetails(coords.lat, coords.lon);
  }

  const enriched = details ? extractLocationFromGeocode(details) : { locality: "", country: "" };
  return {
    locality: cleanText(enriched.locality || parsed.locality),
    country: cleanText(enriched.country || parsed.country),
  };
}

/**
 * Populate missing location fields on a Listing document without overwriting
 * any existing valid values. Explicit form fields take precedence; otherwise
 * the combined address (or coordinates) is used to derive them.
 */
async function applyListingLocationFields(listing, body = {}, options = {}) {
  const { isCreate = false, addressChanged = false } = options;
  const input = body || {};

  const explicitLocation = cleanText(input.location);
  const explicitCity = cleanText(input.city);
  const explicitCountry = cleanText(input.country);
  const bodyAddress = cleanText(input.address);
  const existingAddress = cleanText(listing.address);
  const effectiveAddress = bodyAddress || existingAddress;
  const coords = listing.geometry && Array.isArray(listing.geometry.coordinates)
    ? { lon: listing.geometry.coordinates[0], lat: listing.geometry.coordinates[1] }
    : {};

  let city = explicitCity || (isCreate ? "" : cleanText(listing.city));
  let location = explicitLocation || (isCreate ? "" : cleanText(listing.location));
  let country = explicitCountry || (isCreate ? "" : cleanText(listing.country));

  // Derive when fields are missing, or when the address changed without explicit city/country.
  const needsDerive =
    !city || !location || !country || (addressChanged && !explicitCity && !explicitCountry);

  if (needsDerive && (effectiveAddress || isValidCoordinates(coords.lat, coords.lon))) {
    const derived = await deriveLocation(effectiveAddress, coords);

    if (!city) city = explicitLocation || derived.locality;
    if (!location) location = city || derived.locality;
    if (!country) country = derived.country;
  }

  // Keep location/city aligned when only one of them was supplied or derived.
  if (city && !location) location = city;
  if (location && !city) city = location;

  // Never unset valid existing values.
  if (effectiveAddress) listing.address = effectiveAddress;
  if (city) listing.city = city;
  if (location) listing.location = location;
  if (country) listing.country = country;

  return listing;
}

/**
 * Remove blank location fields from a PUT body so Mongoose does not unset
 * existing valid values before applyListingLocationFields runs.
 */
function stripBlankLocationFields(body = {}) {
  const cleaned = { ...body };
  for (const key of ["location", "city", "country"]) {
    if (cleaned[key] !== undefined && !cleanText(cleaned[key])) {
      delete cleaned[key];
    }
  }
  return cleaned;
}

/**
 * Consistent location display for listing cards:
 * city, country -> city -> location, country -> location -> address -> fallback.
 * Duplicates (e.g. "Fiji, Fiji") are collapsed.
 */
function formatListingLocation(listing) {
  if (!listing) return "Location not provided";

  const city = cleanText(listing.city);
  const location = cleanText(listing.location);
  const country = cleanText(listing.country);
  const primary = city || location;

  const parts = [];
  if (primary) parts.push(primary);
  if (country && primary.toLowerCase() !== country.toLowerCase()) parts.push(country);

  if (parts.length > 0) return parts.join(", ");

  const address = cleanText(listing.address);
  return address || "Location not provided";
}

module.exports = {
  cleanText,
  isValidCoordinates,
  parseAddressParts,
  extractLocationFromGeocode,
  deriveLocation,
  applyListingLocationFields,
  stripBlankLocationFields,
  formatListingLocation,
};
