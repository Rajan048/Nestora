const mongoose = require("mongoose");
const Listing = require("../models/listing");
const User = require("../models/user");

function wantsJson(req) {
  return (
    req.xhr ||
    (req.headers.accept && req.headers.accept.includes("application/json"))
  );
}

function safeListingRedirect(req, listingId) {
  // Preserve original listing URL as redirect destination, but never store
  // an invalid ID that would cause a CastError after login.
  return mongoose.Types.ObjectId.isValid(listingId) && /^[a-fA-F0-9]{24}$/.test(String(listingId))
    ? `/listings/${listingId}`
    : "/listings";
}

async function getListingOrFail(listingId) {
  if (!mongoose.Types.ObjectId.isValid(listingId)) {
    return { error: { status: 400, message: "Invalid listing ID." } };
  }
  const listing = await Listing.findById(listingId).select("_id title");
  if (!listing) {
    return { error: { status: 404, message: "Listing not found." } };
  }
  return { listing };
}

function ensureWishlistAuth(req, res, listingId) {
  if (req.isAuthenticated()) return true;

  const redirectTo = safeListingRedirect(req, listingId);
  if (wantsJson(req)) {
    // For AJAX, tell client where to go (and also set flash via session on next request)
    req.session.redirectUrl = redirectTo;
    req.flash("error", "Please log in to add this property to your wishlist.");
    return res.status(401).json({
      ok: false,
      redirectUrl: `/login?redirect=${encodeURIComponent(redirectTo)}`,
      message: "Please log in to add this property to your wishlist.",
    });
  }

  req.session.redirectUrl = redirectTo;
  req.flash("error", "Please log in to add this property to your wishlist.");
  res.redirect("/login");
  return false;
}

module.exports.addToWishlist = async (req, res) => {
  const { listingId } = req.params;
  if (!ensureWishlistAuth(req, res, listingId)) return;

  const { listing, error } = await getListingOrFail(listingId);
  if (error) {
    if (wantsJson(req)) return res.status(error.status).json({ ok: false, message: error.message });
    req.flash("error", error.message);
    return res.redirect("/listings");
  }

  await User.updateOne(
    { _id: req.user._id },
    { $addToSet: { wishlist: listing._id } }
  );

  if (wantsJson(req)) {
    return res.json({ ok: true, saved: true, listingId: String(listing._id), message: "Saved to your wishlist." });
  }

  req.flash("success", "Saved to your wishlist.");
  return res.redirect(safeListingRedirect(req, listingId));
};

module.exports.removeFromWishlist = async (req, res) => {
  const { listingId } = req.params;
  if (!ensureWishlistAuth(req, res, listingId)) return;

  const { listing, error } = await getListingOrFail(listingId);
  if (error) {
    if (wantsJson(req)) return res.status(error.status).json({ ok: false, message: error.message });
    req.flash("error", error.message);
    return res.redirect("/listings");
  }

  await User.updateOne(
    { _id: req.user._id },
    { $pull: { wishlist: listing._id } }
  );

  if (wantsJson(req)) {
    return res.json({ ok: true, saved: false, listingId: String(listing._id), message: "Removed from your wishlist." });
  }

  req.flash("success", "Removed from your wishlist.");
  const back = req.get("referer");
  // If removed from wishlist page, go back there; otherwise listing page.
  if (back && back.includes("/wishlist")) return res.redirect("/wishlist");
  return res.redirect(safeListingRedirect(req, listingId));
};

module.exports.toggleWishlist = async (req, res) => {
  const { listingId } = req.params;
  if (!ensureWishlistAuth(req, res, listingId)) return;

  const { listing, error } = await getListingOrFail(listingId);
  if (error) {
    if (wantsJson(req)) return res.status(error.status).json({ ok: false, message: error.message });
    req.flash("error", error.message);
    return res.redirect("/listings");
  }

  const user = await User.findById(req.user._id).select("wishlist");
  if (!user) {
    if (wantsJson(req)) return res.status(404).json({ ok: false, message: "User not found." });
    req.flash("error", "User not found.");
    return res.redirect("/listings");
  }
  const exists = (user.wishlist || []).some((id) => id && id.equals(listing._id));

  if (exists) {
    await User.updateOne({ _id: req.user._id }, { $pull: { wishlist: listing._id } });
    if (wantsJson(req)) {
      return res.json({ ok: true, saved: false, listingId: String(listing._id), message: "Removed from your wishlist." });
    }
    req.flash("success", "Removed from your wishlist.");
  } else {
    await User.updateOne({ _id: req.user._id }, { $addToSet: { wishlist: listing._id } });
    if (wantsJson(req)) {
      return res.json({ ok: true, saved: true, listingId: String(listing._id), message: "Saved to your wishlist." });
    }
    req.flash("success", "Saved to your wishlist.");
  }

  const back = req.get("referer");
  if (back && back.includes("/wishlist") && !back.includes(`/listings/${listingId}`)) return res.redirect("/wishlist");
  return res.redirect(safeListingRedirect(req, listingId));
};

module.exports.renderWishlist = async (req, res) => {
  const user = await User.findById(req.user._id).populate({
    path: "wishlist",
    options: { sort: { createdAt: -1 } },
  });

  // Filter out nulls (deleted listings) and also clean dangling refs opportunistically
  const listings = (user?.wishlist || []).filter(Boolean);
  const validIds = new Set(listings.map((l) => String(l._id)));
  const original = (user?.wishlist || []).map((l) => (l ? String(l._id) : null)).filter(Boolean);
  const hadDangling = original.some((id) => !validIds.has(id)) || (user?.wishlist || []).some((l) => !l);
  if (hadDangling) {
    await User.updateOne({ _id: req.user._id }, { $pull: { wishlist: { $nin: listings.map((l) => l._id) } } });
  }

  // Compute rating summary per listing (lightweight; uses reviews array if populated? not populated)
  // We'll fetch ratings in one aggregation-like pass using Listing model is overkill; keep simple.
  const listingIds = listings.map((l) => l._id);
  let ratingMap = new Map();
  if (listingIds.length > 0) {
    const agg = await Listing.aggregate([
      { $match: { _id: { $in: listingIds } } },
      { $lookup: { from: "reviews", localField: "reviews", foreignField: "_id", as: "reviewDocs" } },
      { $project: { avgRating: { $avg: "$reviewDocs.rating" }, reviewCount: { $size: "$reviewDocs" } } },
    ]);
    ratingMap = new Map(agg.map((r) => [String(r._id), { avgRating: r.avgRating, reviewCount: r.reviewCount }]));
  }

  const wishlistCards = listings.map((l) => {
    const meta = ratingMap.get(String(l._id)) || { avgRating: null, reviewCount: 0 };
    return { listing: l, avgRating: meta.avgRating, reviewCount: meta.reviewCount };
  });

  res.render("account/wishlist.ejs", { wishlistCards });
};

// GET gate for logged-out heart clicks (redirects to login with correct flash + return URL)
module.exports.wishlistGate = async (req, res) => {
  const { listingId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(listingId)) {
    req.flash("error", "Listing not found.");
    return res.redirect("/listings");
  }

  const redirectTo = safeListingRedirect(req, listingId);
  if (!req.isAuthenticated()) {
    req.session.redirectUrl = redirectTo;
    req.flash("error", "Please log in to add this property to your wishlist.");
    return res.redirect("/login");
  }

  // Authenticated users hitting the gate just go back to the listing.
  return res.redirect(redirectTo);
};
