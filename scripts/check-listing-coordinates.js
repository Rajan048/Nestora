const mongoose = require("mongoose");
const Listing = require("../models/listing");
require("dotenv").config();

async function checkCoordinates() {
  try {
    await mongoose.connect(process.env.ATLASDB_URL);
    console.log("🌍 Connected to MongoDB\n");

    const listings = await Listing.find({}).select("title address geometry");
    
    console.log(`📋 Found ${listings.length} listings:\n`);
    
    let uniqueCoords = new Set();
    let defaultCoords = 0;
    
    listings.forEach((listing, index) => {
      const coords = listing.geometry?.coordinates;
      const coordKey = coords ? `${coords[0]},${coords[1]}` : 'none';
      uniqueCoords.add(coordKey);
      
      // Check if it's the default Delhi coordinates
      if (coords && coords[0] === 77.1025 && coords[1] === 28.7041) {
        defaultCoords++;
      }
      
      console.log(`${index + 1}. "${listing.title}"`);
      console.log(`   Address: ${listing.address || 'N/A'}`);
      if (coords && coords.length === 2) {
        console.log(`   Coordinates: [${coords[0]}, ${coords[1]}] (lon, lat)`);
        console.log(`   Location: ${coords[1]}, ${coords[0]}`);
      } else {
        console.log(`   Coordinates: Missing or invalid`);
      }
      console.log('');
    });
    
    console.log(`\n📊 Summary:`);
    console.log(`   Total listings: ${listings.length}`);
    console.log(`   Unique coordinate sets: ${uniqueCoords.size}`);
    console.log(`   Using default coordinates: ${defaultCoords}`);
    
    if (uniqueCoords.size === 1) {
      console.log(`\n⚠️  WARNING: All listings have the same coordinates!`);
    }

  } catch (err) {
    console.error("❌ Error:", err);
  } finally {
    mongoose.connection.close();
  }
}

checkCoordinates();

