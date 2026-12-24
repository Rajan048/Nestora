const mongoose = require("mongoose");
const Listing = require("../models/listing");
const Review = require("../models/review");
const Booking = require("../models/booking");
const { isValidObjectId } = require("../utils/objectId");

function wantsJson(req) {
  return (
    req.xhr ||
    req.headers.accept?.includes("application/json") ||
    req.is("application/json")
  );
}

module.exports.createReview = async (req, res) => {
  const { id } = req.params;
  const fail = (status, message) => {
    if (wantsJson(req)) {
      return res.status(status).json({ ok: false, message });
    }
    req.flash("error", message);
    return res.redirect(isValidObjectId(id) ? `/listings/${id}` : "/listings");
  };

  try {
    // Validate the listing before saving anything so no orphaned Review is created.
    if (!isValidObjectId(id)) {
      return fail(404, "Listing not found!");
    }

    const listing = await Listing.findById(id).select("reviews owner");
    if (!listing) {
      return fail(404, "Listing not found!");
    }

    if (
      listing.owner &&
      typeof listing.owner.equals === "function" &&
      listing.owner.equals(req.user._id)
    ) {
      return fail(403, "You cannot review your own listing.");
    }

    const hasBooking = await Booking.exists({
      listing: listing._id,
      user: req.user._id,
    });
    if (!hasBooking) {
      return fail(403, "You can only review listings you have booked.");
    }

    const reviewIds = (listing.reviews || []).filter((rId) =>
      mongoose.Types.ObjectId.isValid(rId)
    );
    const existingReview = await Review.findOne({
      _id: { $in: reviewIds },
      author: req.user._id,
    }).select("_id");
    if (existingReview) {
      return fail(409, "You have already reviewed this listing.");
    }

    const newReview = new Review(req.body.review);
    newReview.author = req.user._id;
    await newReview.save();

    try {
      const updatedListing = await Listing.findByIdAndUpdate(id, {
        $push: { reviews: newReview._id },
      });
      if (!updatedListing) {
        throw new Error("Listing not found during update");
      }
    } catch (updateErr) {
      // Roll back so a failed listing update never leaves an orphaned review.
      await Review.findByIdAndDelete(newReview._id);
      throw updateErr;
    }

    req.flash("success", "New Review Created!");
    return res.redirect(`/listings/${id}`);
  } catch (err) {
    console.error("Create review error:", err.name, "-", err.message);
    if (err.errors) {
      console.error("Validation errors:", Object.keys(err.errors));
    }
    throw err;
  }
};

module.exports.destroyReview = async (req, res) => {
  const { id, reviewId } = req.params;
  if (!isValidObjectId(id) || !isValidObjectId(reviewId)) {
    if (wantsJson(req)) {
      return res.status(400).json({ ok: false, message: "Invalid ID." });
    }
    req.flash("error", "Review not found!");
    return res.redirect("/listings");
  }

  try {
    // Only remove the review if it actually belongs to this listing.
    const updatedListing = await Listing.findOneAndUpdate(
      { _id: id, reviews: reviewId },
      { $pull: { reviews: reviewId } }
    );
    if (!updatedListing) {
      if (wantsJson(req)) {
        return res.status(404).json({ ok: false, message: "Review not found!" });
      }
      req.flash("error", "Review not found!");
      return res.redirect(`/listings/${id}`);
    }

    await Review.findByIdAndDelete(reviewId);

    if (wantsJson(req)) {
      return res.json({
        ok: true,
        reviewId,
        message: "Review deleted successfully.",
      });
    }

    req.flash("success", "Review Deleted!");
    return res.redirect(`/listings/${id}`);
  } catch (err) {
    console.error("Error deleting review:", err);
    if (wantsJson(req)) {
      return res.status(500).json({
        ok: false,
        message: "Failed to delete review. Please try again.",
      });
    }
    req.flash("error", "Failed to delete review.");
    return res.redirect(`/listings/${id}`);
  }
};
