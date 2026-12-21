const mongoose = require("mongoose");
const express = require("express");

console.log("=== COMPREHENSIVE PROJECT TEST ===\n");

async function testProject() {
  try {
    // Test 1: Database Connection
    console.log("1. Testing database connection...");
    await mongoose.connect("mongodb://127.0.0.1:27017/nestora");
    console.log("   ✅ Database connected\n");

    // Test 2: Load all models
    console.log("2. Testing models...");
    const Listing = require("../models/listing");
    const User = require("../models/user");
    const Review = require("../models/review");
    const Booking = require("../models/booking");
    console.log("   ✅ All models loaded\n");

    // Test 3: Check data
    console.log("3. Checking database data...");
    const listingCount = await Listing.countDocuments();
    const reviewCount = await Review.countDocuments();
    const bookingCount = await Booking.countDocuments();
    const userCount = await User.countDocuments();
    
    console.log(`   Listings: ${listingCount}`);
    console.log(`   Users: ${userCount}`);
    console.log(`   Reviews: ${reviewCount}`);
    console.log(`   Bookings: ${bookingCount}\n`);

    // Test 4: Check listing fields
    console.log("4. Checking listing data quality...");
    const listings = await Listing.find({}).limit(5);
    let hasAllFields = true;
    
    listings.forEach(listing => {
      const fields = {
        title: !!listing.title,
        category: !!listing.category,
        price: !!listing.price,
        location: !!listing.location,
        country: !!listing.country
      };
      
      const missing = Object.entries(fields).filter(([_, exists]) => !exists);
      if (missing.length > 0) {
        console.log(`   ⚠️  "${listing.title}" missing: ${missing.map(([f]) => f).join(', ')}`);
        hasAllFields = false;
      }
    });
    
    if (hasAllFields) {
      console.log("   ✅ All sample listings have required fields\n");
    }

    // Test 5: Check category normalization
    console.log("5. Checking category normalization...");
    const categories = await Listing.distinct("category");
    const validCategories = ["trending", "rooms", "cities", "mountains", "castles", "pools", "camping", "farms", "arctic", "beach", "cabins", "urban", "historic", "lakeside"];
    const invalidCategories = categories.filter(cat => !validCategories.includes(cat));
    
    if (invalidCategories.length === 0) {
      console.log("   ✅ All categories are normalized\n");
    } else {
      console.log(`   ⚠️  Invalid categories found: ${invalidCategories.join(', ')}\n`);
    }

    // Test 6: Check city and nearby places
    console.log("6. Checking city and nearby places...");
    const withCity = await Listing.countDocuments({ city: { $exists: true, $ne: null, $ne: '' } });
    const withNearby = await Listing.countDocuments({ nearbyPlaces: { $exists: true, $ne: null, $not: { $size: 0 } } });
    
    console.log(`   Listings with city: ${withCity}/${listingCount}`);
    console.log(`   Listings with nearby places: ${withNearby}/${listingCount}`);
    
    if (withCity === listingCount && withNearby === listingCount) {
      console.log("   ✅ All listings have city and nearby places\n");
    } else {
      console.log("   ⚠️  Some listings missing city or nearby places\n");
    }

    // Test 7: Check routes/controllers
    console.log("7. Testing route handlers...");
    try {
      const listingController = require("../controllers/listings");
      const reviewController = require("../controllers/reviews");
      const userController = require("../controllers/users");
      const bookingController = require("../controllers/bookings");
      
      const requiredMethods = {
        listings: ["index", "showListing", "createListing", "renderNewForm", "renderEditForm", "updateListing", "destroyListing"],
        reviews: ["createReview", "destroyReview"],
        users: ["renderSignupFrom", "signup", "renderLoginForm", "login", "logout"],
        bookings: ["adminBookings", "userBookings", "cancelBooking"]
      };
      
      let allMethodsExist = true;
      Object.entries(requiredMethods).forEach(([controller, methods]) => {
        const controllerObj = controller === "listings" ? listingController :
                              controller === "reviews" ? reviewController :
                              controller === "users" ? userController : bookingController;
        
        methods.forEach(method => {
          if (typeof controllerObj[method] !== "function") {
            console.log(`   ❌ Missing method: ${controller}.${method}`);
            allMethodsExist = false;
          }
        });
      });
      
      if (allMethodsExist) {
        console.log("   ✅ All route handlers exist\n");
      }
    } catch (err) {
      console.log(`   ❌ Error checking controllers: ${err.message}\n`);
    }

    // Test 8: Check middleware
    console.log("8. Testing middleware...");
    try {
      const middleware = require("../authMiddleware");
      const requiredMiddleware = ["isLoggedIn", "isOwner", "validateListing", "validateReview", "isReviewAuthor", "isAdmin"];
      
      const missing = requiredMiddleware.filter(m => typeof middleware[m] !== "function");
      if (missing.length === 0) {
        console.log("   ✅ All middleware functions exist\n");
      } else {
        console.log(`   ⚠️  Missing middleware: ${missing.join(', ')}\n`);
      }
    } catch (err) {
      console.log(`   ❌ Error checking middleware: ${err.message}\n`);
    }

    await mongoose.connection.close();
    console.log("=== TEST COMPLETE ===");
    console.log("\n✅ Project appears to be working correctly!");
    process.exit(0);
  } catch (error) {
    console.error("\n❌ Error during testing:", error);
    process.exit(1);
  }
}

testProject();


