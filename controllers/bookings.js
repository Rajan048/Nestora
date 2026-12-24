const Booking = require("../models/booking");
const Listing = require("../models/listing");
const User = require("../models/user");
const { isValidObjectId } = require("../utils/objectId");

// CUSTOMER: View user's own bookings
module.exports.userBookings = async (req, res) => {
  try {
    // Include active and completed bookings so users can see their full history;
    // the view distinguishes upcoming, completed, and cancelled reservations.
    const userBookings = await Booking.find({
      user: req.user._id
    })
      .populate({
        path: "listing",
        select: "title address image images location country owner",
        // Nested population is required: listing.owner only exists on the
        // populated Listing document, not directly on the Booking schema.
        populate: {
          path: "owner",
          select: "username phone email"
        }
      })
      .sort({ createdAt: -1 });
    
    // Filter out bookings where listing is null (deleted)
    const validBookings = userBookings.filter(booking => booking.listing);

    // Pass only the safe host contact fields for this user's own bookings
    const hostContacts = {};
    const unresolvedOwnerIds = [];
    const toContactInfo = (owner) => ({
      name: typeof owner.username === "string" ? owner.username.trim() : "",
      phone: typeof owner.phone === "string" ? owner.phone.trim() : "",
      email: typeof owner.email === "string" ? owner.email.trim() : "",
    });

    for (const booking of validBookings) {
      const owner = booking.listing.owner;
      if (owner && owner._id) {
        // Nested populate succeeded: owner is a populated User document
        hostContacts[booking._id.toString()] = toContactInfo(owner);
      } else if (owner) {
        // Fallback if owner remained an unpopulated ObjectId
        unresolvedOwnerIds.push(owner.toString());
      }
    }

    if (unresolvedOwnerIds.length > 0) {
      const owners = await User.find({ _id: { $in: unresolvedOwnerIds } }).select("username phone email");
      const ownersById = new Map(owners.map((owner) => [owner._id.toString(), owner]));
      for (const booking of validBookings) {
        const key = booking._id.toString();
        const owner = booking.listing.owner;
        if (!hostContacts[key] && owner && !owner._id) {
          const resolvedOwner = ownersById.get(owner.toString());
          if (resolvedOwner) {
            hostContacts[key] = toContactInfo(resolvedOwner);
          }
        }
      }
    }

    res.render("bookings/user.ejs", { bookings: validBookings, hostContacts });
  } catch (err) {
    console.error("Error fetching user bookings:", err);
    req.flash("error", "Error loading your bookings");
    res.redirect("/listings");
  }
};

// HOST: View bookings for listings owned by the user
module.exports.hostBookings = async (req, res) => {
  try {
    // Find all listings owned by the current user
    const userListings = await Listing.find({ owner: req.user._id }).select("_id");
    const listingIds = userListings.map(listing => listing._id);

    if (listingIds.length === 0) {
      return res.render("bookings/host.ejs", { bookings: [] });
    }

    // Find all bookings for these listings
    const hostBookings = await Booking.find({
      listing: { $in: listingIds }
    })
      .populate({
        path: "listing",
        select: "title address image images location country"
      })
      .populate({
        path: "user",
        select: "username email"
      })
      .sort({ createdAt: -1 });

    // Filter out bookings where listing or user is null (deleted)
    const validBookings = hostBookings.filter(booking => booking.listing && booking.user);

    res.render("bookings/host.ejs", { bookings: validBookings });
  } catch (err) {
    console.error("Error fetching host bookings:", err);
    req.flash("error", "Error loading your host bookings");
    res.redirect("/listings");
  }
};

// CUSTOMER: Cancel booking
module.exports.cancelBooking = async (req, res) => {
  const wantsJson =
    req.xhr ||
    req.headers.accept?.includes("application/json") ||
    req.is("application/json");

  const respondError = (status, message) => {
    if (wantsJson) {
      return res.status(status).json({ ok: false, message });
    }
    req.flash("error", message);
    return res.redirect("/bookings/my-bookings");
  };

  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return respondError(400, "Invalid booking ID");
    }
    const booking = await Booking.findById(id);

    if (!booking) {
      return respondError(404, "Booking not found");
    }

    // Check if user owns this booking
    if (!booking.user.equals(req.user._id)) {
      return respondError(403, "You can only cancel your own bookings");
    }

    // Check if booking is in the past
    const checkInDate = new Date(booking.checkIn);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (checkInDate < today) {
      return respondError(
        400,
        "Cannot cancel a booking that has already started or passed"
      );
    }

    // Delete the booking
    await Booking.findByIdAndDelete(id);

    if (wantsJson) {
      return res.json({
        ok: true,
        bookingId: id,
        message: "Booking cancelled successfully.",
      });
    }

    req.flash("success", "Booking cancelled successfully!");
    return res.redirect("/bookings/my-bookings");
  } catch (err) {
    console.error("Error cancelling booking:", err);
    return respondError(500, "Error cancelling booking. Please try again.");
  }
};

