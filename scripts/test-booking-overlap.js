const mongoose = require("mongoose");
const Booking = require("../models/booking");
const Listing = require("../models/listing");
const User = require("../models/user");

async function testBookingOverlap() {
  try {
    await mongoose.connect("mongodb://127.0.0.1:27017/wanderlust");
    console.log("Connected to database\n");

    // Find bookings with same listing and overlapping dates
    const bookings = await Booking.find({})
      .populate("listing", "title location city")
      .populate("user", "username email")
      .sort({ createdAt: -1 });

    console.log("=== CHECKING FOR OVERLAPPING BOOKINGS ===\n");
    
    // Group bookings by listing
    const bookingsByListing = {};
    bookings.forEach(booking => {
      const listingId = booking.listing._id.toString();
      if (!bookingsByListing[listingId]) {
        bookingsByListing[listingId] = [];
      }
      bookingsByListing[listingId].push(booking);
    });

    let foundOverlaps = false;

    // Check each listing for overlapping bookings
    Object.keys(bookingsByListing).forEach(listingId => {
      const listingBookings = bookingsByListing[listingId];
      
      if (listingBookings.length > 1) {
        // Check all pairs for overlaps
        for (let i = 0; i < listingBookings.length; i++) {
          for (let j = i + 1; j < listingBookings.length; j++) {
            const booking1 = listingBookings[i];
            const booking2 = listingBookings[j];
            
            const checkIn1 = new Date(booking1.checkIn);
            const checkOut1 = new Date(booking1.checkOut);
            const checkIn2 = new Date(booking2.checkIn);
            const checkOut2 = new Date(booking2.checkOut);
            
            // Normalize to midnight
            checkIn1.setHours(0, 0, 0, 0);
            checkOut1.setHours(0, 0, 0, 0);
            checkIn2.setHours(0, 0, 0, 0);
            checkOut2.setHours(0, 0, 0, 0);
            
            // Check if they overlap: booking1.checkIn < booking2.checkOut AND booking1.checkOut > booking2.checkIn
            const overlaps = checkIn1 < checkOut2 && checkOut1 > checkIn2;
            
            if (overlaps) {
              foundOverlaps = true;
              console.log("❌ OVERLAPPING BOOKINGS FOUND!");
              console.log(`Listing: ${booking1.listing.title}`);
              console.log(`Location: ${booking1.listing.city || booking1.listing.location}`);
              console.log(`\nBooking 1:`);
              console.log(`  ID: ${booking1._id}`);
              console.log(`  User: ${booking1.user.username} (${booking1.user.email})`);
              console.log(`  Dates: ${checkIn1.toLocaleDateString()} to ${checkOut1.toLocaleDateString()}`);
              console.log(`\nBooking 2:`);
              console.log(`  ID: ${booking2._id}`);
              console.log(`  User: ${booking2.user.username} (${booking2.user.email})`);
              console.log(`  Dates: ${checkIn2.toLocaleDateString()} to ${checkOut2.toLocaleDateString()}`);
              console.log("\n" + "=".repeat(50) + "\n");
            }
          }
        }
      }
    });

    if (!foundOverlaps) {
      console.log("✅ No overlapping bookings found for the same listing");
    }

    // Show all bookings for reference
    console.log("\n=== ALL BOOKINGS ===");
    bookings.forEach(booking => {
      const checkIn = new Date(booking.checkIn);
      const checkOut = new Date(booking.checkOut);
      console.log(`\nBooking ID: ${booking._id}`);
      console.log(`Listing: ${booking.listing.title} (${booking.listing.city || booking.listing.location})`);
      console.log(`User: ${booking.user.username} (${booking.user.email})`);
      console.log(`Dates: ${checkIn.toLocaleDateString()} to ${checkOut.toLocaleDateString()}`);
    });

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

testBookingOverlap();

