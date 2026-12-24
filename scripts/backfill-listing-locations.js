/**
 * Backfill missing location/city/country fields on existing listings.
 * - Updates ONLY fields that are currently missing/blank.
 * - Never overwrites valid location, city, country, address, or coordinates.
 * - Never modifies prices, images, owners, categories, reviews, or other fields.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const Listing = require("../models/listing");
const { cleanText, deriveLocation } = require("../utils/listingLocation");

async function backfillListingLocations() {
  try {
    if (!process.env.ATLASDB_URL) {
      throw new Error("ATLASDB_URL is not configured.");
    }
    await mongoose.connect(process.env.ATLASDB_URL);
    console.log("Connected to Nestora MongoDB.");

    const listings = await Listing.find({
      $or: [
        { location: { $exists: false } },
        { location: "" },
        { city: { $exists: false } },
        { city: "" },
        { country: { $exists: false } },
        { country: "" },
      ],
    });

    console.log(`Listings with missing location fields: ${listings.length}`);

    let updatedCount = 0;
    let skippedCount = 0;

    for (const listing of listings) {
      const existing = {
        location: cleanText(listing.location),
        city: cleanText(listing.city),
        country: cleanText(listing.country),
        address: cleanText(listing.address),
      };

      const coords =
        listing.geometry && Array.isArray(listing.geometry.coordinates)
          ? { lon: listing.geometry.coordinates[0], lat: listing.geometry.coordinates[1] }
          : {};

      const derived = await deriveLocation(existing.address, coords);
      const locality = derived.locality;
      const country = derived.country;

      const patch = {};
      if (!existing.location && locality) patch.location = locality;
      if (!existing.city && locality) patch.city = locality;
      if (!existing.country && country) patch.country = country;

      // Nothing safe to backfill (leave the document untouched).
      if (Object.keys(patch).length === 0) {
        skippedCount++;
        console.log(`  - Skipped "${listing.title}" (no reliable location data to derive).`);
        continue;
      }

      // Guard: never overwrite a field that already has a valid value.
      for (const key of ["location", "city", "country"]) {
        if (existing[key] && patch[key] !== undefined) {
          delete patch[key];
        }
      }
      if (Object.keys(patch).length === 0) {
        skippedCount++;
        continue;
      }

      await Listing.updateOne({ _id: listing._id }, { $set: patch });
      updatedCount++;
      console.log(`  - Backfilled "${listing.title}" (${listing._id}): ${JSON.stringify(patch)}`);
    }

    const remaining = await Listing.countDocuments({
      $or: [
        { location: { $exists: false } },
        { location: "" },
        { city: { $exists: false } },
        { city: "" },
        { country: { $exists: false } },
        { country: "" },
      ],
    });

    console.log("\n=== BACKFILL SUMMARY ===");
    console.log(`Updated listings: ${updatedCount}`);
    console.log(`Skipped listings: ${skippedCount}`);
    console.log(`Listings still missing location fields: ${remaining}`);
  } catch (err) {
    console.error("Backfill failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
    console.log("MongoDB connection closed.");
  }
}

backfillListingLocations();
