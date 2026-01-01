const mongoose = require("mongoose");
const Listing = require("../models/listing");

async function testCloudinaryUploads() {
  try {
    await mongoose.connect("mongodb://127.0.0.1:27017/wanderlust");
    console.log("Connected to database\n");

    // Get all listings
    const listings = await Listing.find({}).sort({ createdAt: -1 }).limit(10);
    
    console.log("=== CHECKING CLOUDINARY UPLOADS ===\n");
    console.log(`Total listings checked: ${listings.length}\n`);
    
    let cloudinaryCount = 0;
    let localCount = 0;
    let missingCount = 0;
    
    listings.forEach((listing, index) => {
      if (!listing.image || !listing.image.url) {
        missingCount++;
        console.log(`${index + 1}. ❌ MISSING IMAGE: "${listing.title}"`);
        console.log(`   ID: ${listing._id}`);
        return;
      }
      
      const imageUrl = listing.image.url;
      const isCloudinary = imageUrl.includes('cloudinary.com') || imageUrl.includes('res.cloudinary.com');
      
      if (isCloudinary) {
        cloudinaryCount++;
        console.log(`${index + 1}. ✅ CLOUDINARY: "${listing.title}"`);
        console.log(`   URL: ${imageUrl.substring(0, 80)}...`);
      } else {
        localCount++;
        console.log(`${index + 1}. ⚠️  LOCAL/OTHER: "${listing.title}"`);
        console.log(`   URL: ${imageUrl}`);
      }
    });
    
    console.log("\n" + "=".repeat(60));
    console.log("\nSUMMARY:");
    console.log(`✅ Cloudinary uploads: ${cloudinaryCount}`);
    console.log(`⚠️  Local/Other URLs: ${localCount}`);
    console.log(`❌ Missing images: ${missingCount}`);
    console.log(`\nTotal: ${listings.length} listings`);
    
    if (localCount > 0 || missingCount > 0) {
      console.log("\n⚠️  WARNING: Some listings are not using Cloudinary!");
      console.log("   Make sure:");
      console.log("   1. Environment variables (CLOUD_NAME, CLOUD_API_KEY, CLOUD_API_SECRET) are set");
      console.log("   2. Cloudinary configuration in cloudConfig.js is correct");
      console.log("   3. The multer upload middleware is working properly");
    } else {
      console.log("\n✅ All checked listings are using Cloudinary!");
    }
    
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

testCloudinaryUploads();

