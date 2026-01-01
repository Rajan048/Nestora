const mongoose = require("mongoose");
const Listing = require("../models/listing");

async function normalizeCategories() {
  try {
    await mongoose.connect("mongodb://127.0.0.1:27017/wanderlust");
    console.log("Connected to database");

    const listings = await Listing.find({});
    console.log(`Found ${listings.length} listings to normalize`);

    let updated = 0;
    for (const listing of listings) {
      if (listing.category) {
        const normalized = String(listing.category).toLowerCase().trim();
        const categoryMap = {
          "trending": "trending",
          "rooms": "rooms",
          "iconic cities": "cities",
          "cities": "cities",
          "mountains": "mountains",
          "castles": "castles",
          "amazing pools": "pools",
          "pools": "pools",
          "camping": "camping",
          "farms": "farms",
          "arctic": "arctic",
          "beachfront": "beach",
          "beach": "beach",
          "cabins": "cabins",
          "urban stays": "urban",
          "urban": "urban",
          "historic": "historic",
          "lakeside": "lakeside"
        };
        
        const newCategory = categoryMap[normalized] || "trending";
        if (listing.category !== newCategory) {
          listing.category = newCategory;
          await listing.save();
          updated++;
          console.log(`Updated listing "${listing.title}": ${listing.category} -> ${newCategory}`);
        }
      } else {
        listing.category = "trending";
        await listing.save();
        updated++;
        console.log(`Set default category for listing "${listing.title}"`);
      }
    }

    console.log(`\nNormalization complete! Updated ${updated} listings.`);
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Error normalizing categories:", error);
    process.exit(1);
  }
}

normalizeCategories();


