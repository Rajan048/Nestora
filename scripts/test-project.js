const mongoose = require("mongoose");
const express = require("express");

console.log("=== TESTING PROJECT ===\n");

// Test 1: Check if all required files exist
const fs = require("fs");
const path = require("path");

const requiredFiles = [
  "app.js",
  "models/listing.js",
  "models/user.js",
  "models/review.js",
  "models/booking.js",
  "routes/listing.js",
  "routes/review.js",
  "routes/user.js",
  "routes/bookings.js",
  "controllers/listings.js",
  "controllers/reviews.js",
  "controllers/users.js",
  "controllers/bookings.js",
  "authMiddleware.js",
  "schema.js",
  "views/layouts/boilerplate.ejs",
  "views/includes/navbar.ejs",
  "views/listings/index.ejs",
  "views/listings/show.ejs",
  "views/listings/new.ejs",
  "views/listings/edit.ejs",
  "views/bookings/admin.ejs",
  "views/bookings/user.ejs"
];

console.log("1. Checking required files...");
let missingFiles = [];
requiredFiles.forEach(file => {
  if (!fs.existsSync(file)) {
    missingFiles.push(file);
    console.log(`   ❌ Missing: ${file}`);
  }
});
if (missingFiles.length === 0) {
  console.log("   ✅ All required files exist\n");
} else {
  console.log(`   ⚠️  ${missingFiles.length} file(s) missing\n`);
}

// Test 2: Check database connection
console.log("2. Testing database connection...");
mongoose.connect("mongodb://127.0.0.1:27017/nestora")
  .then(async () => {
    console.log("   ✅ Database connection successful");
    
    // Test 3: Check models
    console.log("\n3. Testing models...");
    try {
      const Listing = require("../models/listing");
      const User = require("../models/user");
      const Review = require("../models/review");
      const Booking = require("../models/booking");
      console.log("   ✅ All models loaded successfully");
      
      // Test 4: Check data
      console.log("\n4. Checking database data...");
      const listingCount = await Listing.countDocuments();
      const userCount = await Listing.countDocuments();
      const reviewCount = await Review.countDocuments();
      const bookingCount = await Booking.countDocuments();
      
      console.log(`   Listings: ${listingCount}`);
      console.log(`   Reviews: ${reviewCount}`);
      console.log(`   Bookings: ${bookingCount}`);
      
      // Check if listings have required fields
      const sampleListing = await Listing.findOne();
      if (sampleListing) {
        console.log("\n5. Checking listing fields...");
        const fields = {
          "title": sampleListing.title ? "✅" : "❌",
          "category": sampleListing.category ? "✅" : "❌",
          "city": sampleListing.city ? "✅" : "❌",
          "nearbyPlaces": sampleListing.nearbyPlaces && sampleListing.nearbyPlaces.length > 0 ? "✅" : "❌"
        };
        Object.entries(fields).forEach(([field, status]) => {
          console.log(`   ${field}: ${status}`);
        });
      }
      
    } catch (err) {
      console.log(`   ❌ Error loading models: ${err.message}`);
    }
    
    await mongoose.connection.close();
    console.log("\n=== TEST COMPLETE ===");
    process.exit(0);
  })
  .catch(err => {
    console.log(`   ❌ Database connection failed: ${err.message}`);
    console.log("\n=== TEST COMPLETE ===");
    process.exit(1);
  });

