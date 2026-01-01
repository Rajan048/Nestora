const mongoose = require("mongoose");
const Listing = require("../models/listing");
const User = require("../models/user");

async function checkNewListings() {
  try {
    await mongoose.connect("mongodb://127.0.0.1:27017/wanderlust");
    console.log("Connected to database\n");

    // Get all listings sorted by creation date (newest first)
    const allListings = await Listing.find({})
      .sort({ createdAt: -1 })
      .populate("owner", "username");
    
    console.log("=== CHECKING NEW LISTINGS FOR CLOUDINARY ===\n");
    console.log(`Total listings: ${allListings.length}\n`);
    
    // Check if any listings have Cloudinary URLs
    const cloudinaryListings = allListings.filter(l => 
      l.image?.url?.includes('cloudinary.com') || 
      l.image?.url?.includes('res.cloudinary.com')
    );
    
    const unsplashListings = allListings.filter(l => 
      l.image?.url?.includes('unsplash.com')
    );
    
    const otherListings = allListings.filter(l => 
      l.image?.url && 
      !l.image.url.includes('cloudinary.com') && 
      !l.image.url.includes('res.cloudinary.com') &&
      !l.image.url.includes('unsplash.com')
    );
    
    console.log("📊 BREAKDOWN:");
    console.log(`✅ Cloudinary uploads: ${cloudinaryListings.length}`);
    console.log(`📷 Unsplash URLs (seed data): ${unsplashListings.length}`);
    console.log(`⚠️  Other URLs: ${otherListings.length}`);
    console.log(`❌ Missing images: ${allListings.filter(l => !l.image?.url).length}`);
    
    if (cloudinaryListings.length > 0) {
      console.log("\n✅ NEW LISTINGS WITH CLOUDINARY:");
      cloudinaryListings.slice(0, 5).forEach((listing, i) => {
        console.log(`\n${i + 1}. "${listing.title}"`);
        console.log(`   Owner: ${listing.owner?.username || 'Unknown'}`);
        console.log(`   Created: ${new Date(listing.createdAt).toLocaleDateString()}`);
        console.log(`   URL: ${listing.image.url.substring(0, 80)}...`);
      });
    }
    
    if (otherListings.length > 0) {
      console.log("\n⚠️  LISTINGS WITH OTHER URLS:");
      otherListings.slice(0, 3).forEach((listing, i) => {
        console.log(`\n${i + 1}. "${listing.title}"`);
        console.log(`   URL: ${listing.image?.url || 'NO URL'}`);
      });
    }
    
    console.log("\n" + "=".repeat(60));
    
    // Check configuration
    console.log("\n🔧 CONFIGURATION CHECK:");
    try {
      const cloudConfig = require("../cloudConfig");
      console.log("✅ cloudConfig.js exists and is valid");
      
      // Check if env vars are set (without exposing values)
      const hasCloudName = !!process.env.CLOUD_NAME;
      const hasApiKey = !!process.env.CLOUD_API_KEY;
      const hasApiSecret = !!process.env.CLOUD_API_SECRET;
      
      console.log(`   CLOUD_NAME: ${hasCloudName ? '✅ Set' : '❌ Missing'}`);
      console.log(`   CLOUD_API_KEY: ${hasApiKey ? '✅ Set' : '❌ Missing'}`);
      console.log(`   CLOUD_API_SECRET: ${hasApiSecret ? '✅ Set' : '❌ Missing'}`);
      
      if (hasCloudName && hasApiKey && hasApiSecret) {
        console.log("\n✅ Cloudinary is properly configured!");
        if (cloudinaryListings.length === 0) {
          console.log("\n⚠️  WARNING: No Cloudinary uploads found.");
          console.log("   This could mean:");
          console.log("   1. No new listings have been created through the form yet");
          console.log("   2. All listings are from seed data (Unsplash URLs)");
          console.log("   3. There might be an issue with the upload middleware");
        } else {
          console.log("\n✅ New listings ARE being uploaded to Cloudinary!");
        }
      } else {
        console.log("\n❌ Cloudinary environment variables are missing!");
        console.log("   Set them in your .env file");
      }
    } catch (err) {
      console.log("❌ Error checking configuration:", err.message);
    }
    
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

checkNewListings();

