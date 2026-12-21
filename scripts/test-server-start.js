// Test if the server can start without errors
const mongoose = require("mongoose");

// Mock console.log to capture output
let output = [];
const originalLog = console.log;
console.log = (...args) => {
  output.push(args.join(" "));
  originalLog(...args);
};

const originalError = console.error;
console.error = (...args) => {
  output.push("ERROR: " + args.join(" "));
  originalError(...args);
};

async function testServerStart() {
  try {
    console.log("=== TESTING SERVER STARTUP ===\n");
    
    // Connect to database first
    await mongoose.connect("mongodb://127.0.0.1:27017/nestora");
    console.log("✅ Database connected");
    
    // Test all imports
    console.log("\nTesting imports...");
    const express = require("express");
    const Listing = require("../models/listing");
    const User = require("../models/user");
    const Review = require("../models/review");
    const Booking = require("../models/booking");
    const listingController = require("../controllers/listings");
    const reviewController = require("../controllers/reviews");
    const userController = require("../controllers/users");
    const bookingController = require("../controllers/bookings");
    const middleware = require("../authMiddleware");
    const listingRouter = require("../routes/listing");
    const reviewRouter = require("../routes/review");
    const userRouter = require("../routes/user");
    const bookingRoutes = require("../routes/bookings");
    
    console.log("✅ All modules imported successfully");
    
    // Test app.js syntax by parsing it
    const fs = require("fs");
    const path = require("path");
    const appJsPath = path.join(__dirname, "..", "app.js");
    const appJsContent = fs.readFileSync(appJsPath, "utf8");
    try {
      require("vm").createScript(appJsContent);
      console.log("✅ app.js syntax is valid");
    } catch (err) {
      console.error("❌ app.js syntax error:", err.message);
      process.exit(1);
    }
    
    await mongoose.connection.close();
    console.log("\n=== SERVER STARTUP TEST COMPLETE ===");
    console.log("✅ Project is ready to run!");
    process.exit(0);
  } catch (error) {
    console.error("\n❌ Fatal error:", error.message);
    if (error.stack) {
      console.error("Stack:", error.stack);
    }
    process.exit(1);
  }
}

testServerStart();

