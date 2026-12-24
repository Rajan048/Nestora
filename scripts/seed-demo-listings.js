/**
 * Safely seed the 29 sample demo listings under an existing host account.
 * - Verifies the host User document exists before inserting.
 * - Validates every converted listing against the actual Mongoose Listing schema.
 * - Skips listings whose title already exists for this owner.
 * - Never deletes, overwrites, or modifies existing records.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const Listing = require("../models/listing");
const User = require("../models/user");
const {
  data: sampleListings,
  propertyMetadata,
  convertListings,
} = require("../init/data");

const HOST_ID = "6b26a36c0898689cc3deff45";
const EXPECTED_COUNT = 29;

async function seedDemoListings() {
  try {
    if (!process.env.ATLASDB_URL) {
      throw new Error("ATLASDB_URL is not configured.");
    }
    await mongoose.connect(process.env.ATLASDB_URL);
    console.log("Connected to Nestora MongoDB.");

    if (!mongoose.Types.ObjectId.isValid(HOST_ID)) {
      throw new Error(`Invalid host ObjectId: ${HOST_ID}`);
    }

    const host = await User.findById(HOST_ID).select("_id username email isHost");
    if (!host) {
      throw new Error(`Host user does not exist: ${HOST_ID}. Aborting seed.`);
    }
    console.log(
      `Verified existing host: ${host.username || "(no username)"} (${host._id}) | isHost: ${Boolean(host.isHost)}`
    );

    if (sampleListings.length !== EXPECTED_COUNT) {
      throw new Error(
        `Expected ${EXPECTED_COUNT} sample listings, found ${sampleListings.length}.`
      );
    }
    const metadataEntries = Object.keys(propertyMetadata);
    if (metadataEntries.length !== EXPECTED_COUNT) {
      throw new Error(
        `Expected ${EXPECTED_COUNT} propertyMetadata entries, found ${metadataEntries.length}.`
      );
    }

    const converted = convertListings(host._id);

    // Validate every converted listing against the real Mongoose schema and mapping rules
    for (let i = 0; i < converted.length; i++) {
      const item = converted[i];
      const original = sampleListings[i];
      if (item.title !== original.title) {
        throw new Error(`Title mismatch at index ${i}.`);
      }
      const doc = new Listing(item);
      const validationError = doc.validateSync();
      if (validationError) {
        throw new Error(`Schema validation failed for "${item.title}": ${validationError.message}`);
      }
      if (
        item.image.url !== original.image.url ||
        item.image.filename !== "" ||
        item.price !== original.price ||
        item.location !== original.location ||
        item.country !== original.country ||
        item.address !== `${original.location}, ${original.country}` ||
        item.owner.toString() !== HOST_ID ||
        !Array.isArray(item.images) || item.images.length !== 0 ||
        !Array.isArray(item.amenities) || item.amenities.length !== 0 ||
        !Array.isArray(item.reviews) || item.reviews.length !== 0 ||
        item.geometry.type !== "Point" ||
        !Array.isArray(item.geometry.coordinates) || item.geometry.coordinates.length !== 2
      ) {
        throw new Error(`Mapping validation failed for "${item.title}".`);
      }
    }
    console.log(`Validated all ${converted.length} converted listings against the Listing schema.`);

    // Detect existing demo listings by (title, owner)
    const titles = converted.map((item) => item.title);
    const existingDocs = await Listing.find({ owner: host._id, title: { $in: titles } }).select("title");
    const existingTitles = new Set(existingDocs.map((doc) => doc.title));

    const existing = [];
    const inserted = [];
    const failed = [];

    for (const item of converted) {
      if (existingTitles.has(item.title)) {
        existing.push(item.title);
        continue;
      }
      try {
        const created = await Listing.create(item);
        inserted.push({ title: created.title, price: created.price });
      } catch (err) {
        failed.push({ title: item.title, error: err.message });
      }
    }

    console.log("\n=== SEED SUMMARY ===");
    console.log(`Total sample listings: ${EXPECTED_COUNT}`);
    console.log(`Already existing listings: ${existing.length}`);
    if (existing.length) console.log(`  - ${existing.join("\n  - ")}`);
    console.log(`Newly inserted listings: ${inserted.length}`);
    if (inserted.length) {
      console.log(`  - ${inserted.map((l) => `${l.title} (₹${l.price})`).join("\n  - ")}`);
    }
    console.log(`Failed listings: ${failed.length}`);
    if (failed.length) {
      failed.forEach((f) => console.log(`  - ${f.title}: ${f.error}`));
    }

    // Confirm final state in MongoDB
    const totalForOwner = await Listing.countDocuments({ owner: host._id });
    const demoInDb = await Listing.countDocuments({ owner: host._id, title: { $in: titles } });
    console.log(`\nMongoDB confirmation: ${demoInDb}/${EXPECTED_COUNT} demo listings present; ${totalForOwner} total listings owned by this host.`);
  } catch (err) {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
    console.log("MongoDB connection closed.");
  }
}

seedDemoListings();
