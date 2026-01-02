const express = require("express");
const router = express.Router();
const Booking = require("../models/booking");
const Listing = require("../models/listing");
const { isLoggedIn } = require("../middleware");
const bookingController = require("../controllers/bookings");

// HOST: View bookings for listings owned by user (specific route - must come before /:id)
router.get("/host", isLoggedIn, bookingController.hostBookings);

// CUSTOMER: View user's own bookings (specific route - must come before /:id)
router.get("/my-bookings", isLoggedIn, bookingController.userBookings);

// CREATE BOOKING
router.post("/:id", isLoggedIn, async (req, res) => {
  const listingId = req.params.id;
  try {
    const { checkIn, checkOut, guests } = req.body;

    // Validate input
    if (!checkIn || !checkOut || !guests) {
      req.flash("error", "Please fill in all fields");
      return res.redirect(`/listings/${listingId}`);
    }

    const listing = await Listing.findById(listingId);
    if (!listing) {
      req.flash("error", "Listing not found");
      return res.redirect("/listings");
    }

    // ❌ OWNER CANNOT BOOK OWN LISTING
    if (listing.owner.equals(req.user._id)) {
      req.flash("error", "You cannot book your own listing");
      return res.redirect(`/listings/${listingId}`);
    }

    // ❌ INVALID DATES
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);

    if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime())) {
      req.flash("error", "Invalid date format");
      return res.redirect(`/listings/${listingId}`);
    }

    // Normalize dates to midnight (start of day) for accurate comparison
    checkInDate.setHours(0, 0, 0, 0);
    checkOutDate.setHours(0, 0, 0, 0);

    if (checkOutDate <= checkInDate) {
      req.flash("error", "Check-out date must be after check-in date");
      return res.redirect(`/listings/${listingId}`);
    }

    // ❌ DOUBLE BOOKING CHECK
    // Check for overlapping bookings: two date ranges overlap if:
    // existing.checkIn < new.checkOut AND existing.checkOut > new.checkIn
    // Since we normalize dates to midnight, MongoDB Date comparison works correctly
    const overlappingBooking = await Booking.findOne({
      listing: listing._id,
      checkIn: { $lt: checkOutDate },
      checkOut: { $gt: checkInDate }
    });

    if (overlappingBooking) {
      req.flash("error", "Selected dates are already booked. Please choose different dates.");
      return res.redirect(`/listings/${listingId}`);
    }

    // Validate guests
    const numGuests = parseInt(guests, 10);
    if (isNaN(numGuests) || numGuests < 1) {
      req.flash("error", "Number of guests must be at least 1");
      return res.redirect(`/listings/${listingId}`);
    }

    // ✅ PRICE CALCULATION
    const days =
      (checkOutDate - checkInDate) / (1000 * 60 * 60 * 24);

    const totalPrice = days * listing.price;
    const gstAmount = totalPrice * 0.18; // 18% GST
    const totalPriceWithGST = totalPrice + gstAmount;

    // ✅ CREATE BOOKING
    // Use normalized dates (midnight) for storage
    const booking = new Booking({
      listing: listing._id,
      user: req.user._id,
      checkIn: checkInDate,
      checkOut: checkOutDate,
      guests: numGuests,
      totalPrice,
      gstAmount,
      totalPriceWithGST
    });

    await booking.save();

    req.flash("success", "Booking confirmed!");
    res.redirect(`/listings/${listingId}`);

  } catch (err) {
    console.error("Booking error:", err);
    console.error("Error stack:", err.stack);
    let errorMessage = "Something went wrong while booking";
    
    // Provide more specific error messages
    if (err.name === "ValidationError") {
      errorMessage = Object.values(err.errors).map(e => e.message).join(", ");
    } else if (err.message) {
      errorMessage = err.message;
    }
    
    req.flash("error", errorMessage);
    res.redirect(`/listings/${listingId}`);
  }
});

// CUSTOMER: Cancel booking
router.delete("/:id", isLoggedIn, bookingController.cancelBooking);

module.exports = router;

