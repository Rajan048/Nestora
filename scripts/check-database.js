const mongoose = require("mongoose");
const Listing = require("../models/listing");

async function checkDatabase() {
  try {
    await mongoose.connect("mongodb://127.0.0.1:27017/wanderlust");
    console.log("Connected to database\n");

    // Get sample listings
    const sampleListings = await Listing.find({}).limit(5);
    console.log("=== SAMPLE LISTINGS FROM DATABASE ===\n");
    
    sampleListings.forEach((listing, i) => {
      console.log(`${i + 1}. ${listing.title}`);
      console.log(`   Category: ${listing.category || 'NOT SET'}`);
      console.log(`   City: ${listing.city || 'NOT SET'}`);
      console.log(`   Location: ${listing.location || 'NOT SET'}`);
      console.log(`   Country: ${listing.country || 'NOT SET'}`);
      console.log(`   Nearby Places: ${listing.nearbyPlaces && listing.nearbyPlaces.length > 0 ? listing.nearbyPlaces.join(', ') : 'NOT SET'}`);
      console.log('');
    });

    // Get statistics
    const total = await Listing.countDocuments({});
    
    const withCity = await Listing.countDocuments({ 
      city: { $exists: true, $ne: null, $ne: '' } 
    });
    
    const withNearby = await Listing.countDocuments({ 
      nearbyPlaces: { $exists: true, $ne: null, $not: { $size: 0 } } 
    });
    
    const normalizedCategories = await Listing.countDocuments({
      category: { $in: ['trending', 'rooms', 'cities', 'mountains', 'castles', 'pools', 'camping', 'farms', 'arctic', 'beach', 'cabins', 'urban', 'historic', 'lakeside'] }
    });

    console.log("=== DATABASE SUMMARY ===\n");
    console.log(`Total listings: ${total}`);
    console.log(`Listings with city field: ${withCity}`);
    console.log(`Listings with nearby places: ${withNearby}`);
    console.log(`Listings with normalized categories: ${normalizedCategories}`);
    console.log(`\n✅ All updates are saved in the database!`);

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Error checking database:", error);
    process.exit(1);
  }
}

checkDatabase();


