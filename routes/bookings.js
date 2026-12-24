const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Booking = require("../models/booking");
const Listing = require("../models/listing");
const { isLoggedIn, isHost } = require("../authMiddleware");
const ExpressError = require("../utils/ExpressError");
const { isValidObjectId } = require("../utils/objectId");
const bookingController = require("../controllers/bookings");

// HOST: View bookings for listings owned by user (specific route - must come before /:id)
router.get("/host", isLoggedIn, isHost, bookingController.hostBookings);

// CUSTOMER: View user's own bookings (specific route - must come before /:id)
router.get("/my-bookings", isLoggedIn, bookingController.userBookings);

// CREATE BOOKING
router.post("/:id", isLoggedIn, async (req, res, next) => {
  const listingId = req.params.id;
  const wantsJson =
    req.xhr ||
    req.headers.accept?.includes("application/json") ||
    req.is("application/json");

  const fail = (status, message, redirectTo = `/listings/${listingId}`) => {
    if (wantsJson) {
      return res.status(status).json({ ok: false, message });
    }
    if (status === 403) {
      return next(new ExpressError(403, message));
    }
    req.flash("error", message);
    return res.redirect(redirectTo);
  };

  try {
    // 1. Validate property ID
    if (!isValidObjectId(listingId)) {
      return fail(400, "Invalid property ID.", "/listings");
    }

    // 2. Retrieve requested property from database
    const listing = await Listing.findById(listingId);
    if (!listing) {
      return fail(404, "Listing not found", "/listings");
    }

    // 3. Validate property owner reference
    if (!listing.owner || !mongoose.Types.ObjectId.isValid(listing.owner)) {
      return fail(400, "Property owner information is missing or invalid.", "/listings");
    }

    // 4. Prevent owner from booking their own property (regardless of Guest/Host mode)
    if (listing.owner.equals(req.user._id)) {
      return fail(403, "You cannot book your own property.");
    }

    const { checkIn, checkOut, guests } = req.body;

    // Validate input
    if (!checkIn || !checkOut || !guests) {
      return fail(400, "Please fill in all fields");
    }

    // ❌ INVALID DATES
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);

    if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime())) {
      return fail(400, "Invalid date format");
    }

    // Normalize dates to midnight (start of day) for accurate comparison
    checkInDate.setHours(0, 0, 0, 0);
    checkOutDate.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (checkInDate < today) {
      return fail(400, "Check-in date cannot be in the past");
    }

    if (checkOutDate <= checkInDate) {
      return fail(400, "Check-out date must be after check-in date");
    }

    // Validate guests
    const numGuests = parseInt(guests, 10);
    if (isNaN(numGuests) || numGuests < 1) {
      return fail(400, "Number of guests must be at least 1");
    }

    // ✅ PRICE CALCULATION
    const days = (checkOutDate - checkInDate) / (1000 * 60 * 60 * 24);
    const totalPrice = days * listing.price;
    const gstAmount = totalPrice * 0.18; // 18% GST
    const totalPriceWithGST = totalPrice + gstAmount;

    // ❌ DOUBLE BOOKING CHECK + INSERT
    // Perform the overlap check and insert inside a transaction when supported
    // (replica sets / Atlas) so two concurrent requests cannot double-book.
    // Two ranges overlap if existing.checkIn < new.checkOut AND existing.checkOut > new.checkIn.
    const overlapQuery = {
      listing: listing._id,
      checkIn: { $lt: checkOutDate },
      checkOut: { $gt: checkInDate },
    };
    const newBookingData = {
      listing: listing._id,
      user: req.user._id,
      checkIn: checkInDate,
      checkOut: checkOutDate,
      guests: numGuests,
      totalPrice,
      gstAmount,
      totalPriceWithGST,
    };

    const session = await mongoose.startSession();
    let usedTransaction = false;
    let conflict = false;
    let booking = null;

    try {
      await session.withTransaction(async () => {
        usedTransaction = true;
        const existing = await Booking.findOne(overlapQuery).session(session);
        if (existing) {
          conflict = true;
          return;
        }
        const docs = await Booking.create([newBookingData], { session });
        booking = docs[0];
      });
    } catch (txErr) {
      if (usedTransaction) throw txErr;
      // Standalone MongoDB does not support transactions; fall back to check-then-insert.
      const existing = await Booking.findOne(overlapQuery);
      if (existing) {
        conflict = true;
      } else {
        booking = await Booking.create(newBookingData);
      }
    } finally {
      await session.endSession();
    }

    if (conflict) {
      return fail(409, "Selected dates are already booked. Please choose different dates.");
    }

    if (!booking) {
      return fail(500, "Something went wrong while booking");
    }

    req.flash("success", "Booking confirmed!");
    return res.redirect(`/listings/${listingId}`);
  } catch (err) {
    console.error("Booking error:", err);
    console.error("Error stack:", err.stack);
    let errorMessage = "Something went wrong while booking";

    if (err.name === "ValidationError") {
      errorMessage = Object.values(err.errors).map((e) => e.message).join(", ");
    } else if (err.message) {
      errorMessage = err.message;
    }

    return fail(500, errorMessage);
  }
});

// CUSTOMER: Cancel booking
router.delete("/:id", isLoggedIn, bookingController.cancelBooking);

module.exports = router;
