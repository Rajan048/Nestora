const mongoose = require("mongoose");
const Listing = require("../models/listing");

// Nearby places suggestions based on category
const nearbyPlacesByCategory = {
  "trending": ["City Center", "Shopping Mall", "Restaurant District", "Entertainment Hub"],
  "rooms": ["Downtown Area", "Shopping District", "Local Markets", "Cafes"],
  "cities": ["Historic District", "Museums", "Art Galleries", "City Parks", "Shopping Streets"],
  "mountains": ["Hiking Trails", "Scenic Viewpoints", "Mountain Lakes", "Wildlife Sanctuaries"],
  "castles": ["Historic Sites", "Museums", "Gardens", "Medieval Villages"],
  "pools": ["Beach", "Water Parks", "Resort Areas", "Spa Centers"],
  "camping": ["National Parks", "Hiking Trails", "Lakes", "Wildlife Areas"],
  "farms": ["Farm Markets", "Countryside Trails", "Local Villages", "Nature Reserves"],
  "arctic": ["Ice Caves", "Northern Lights Viewing", "Ski Resorts", "Wildlife Tours"],
  "beach": ["Beach Clubs", "Water Sports", "Seafood Restaurants", "Beach Markets"],
  "cabins": ["Forest Trails", "Lakes", "Wildlife Viewing", "Mountain Views"],
  "urban": ["City Center", "Shopping Malls", "Nightlife", "Cultural Centers"],
  "historic": ["Historic Sites", "Museums", "Heritage Buildings", "Old Town"],
  "lakeside": ["Boating", "Fishing Spots", "Nature Trails", "Lakeside Parks"]
};

// Generic nearby places
const genericPlaces = [
  "Shopping Center",
  "Restaurants",
  "Parks",
  "Museums",
  "Entertainment Venues",
  "Local Markets",
  "Tourist Attractions"
];

function getRandomNearbyPlaces(category, count = 3) {
  const categoryPlaces = nearbyPlacesByCategory[category] || genericPlaces;
  const shuffled = [...categoryPlaces].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

async function addNearbyPlaces() {
  try {
    await mongoose.connect("mongodb://127.0.0.1:27017/wanderlust");
    console.log("Connected to database");

    const listings = await Listing.find({});
    console.log(`Found ${listings.length} listings`);

    let updated = 0;
    for (const listing of listings) {
      // Skip if already has nearby places
      if (listing.nearbyPlaces && listing.nearbyPlaces.length > 0) {
        console.log(`Skipping "${listing.title}" - already has nearby places`);
        continue;
      }

      // Get category (normalize to lowercase)
      const category = (listing.category || "trending").toLowerCase();
      
      // Get random nearby places based on category
      const nearbyPlaces = getRandomNearbyPlaces(category, 3);
      
      listing.nearbyPlaces = nearbyPlaces;
      await listing.save();
      updated++;
      
      console.log(`Added nearby places to "${listing.title}" (${category}): ${nearbyPlaces.join(", ")}`);
    }

    console.log(`\nComplete! Updated ${updated} listings with nearby places.`);
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Error adding nearby places:", error);
    process.exit(1);
  }
}

addNearbyPlaces();


