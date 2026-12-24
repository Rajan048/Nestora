const User = require("../models/user");
const Listing = require("../models/listing");
const Booking = require("../models/booking");
const Review = require("../models/review");
const {
  uploadBufferToCloudinary,
  destroyCloudinaryByFilename,
  PROFILE_AVATAR_FOLDER,
} = require("../cloudConfig");

const ALLOWED_AVATAR_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

function wantsJson(req) {
  return (
    req.xhr ||
    (req.headers.accept && req.headers.accept.includes("application/json")) ||
    (req.headers["content-type"] &&
      req.headers["content-type"].includes("multipart/form-data") &&
      req.headers.accept &&
      req.headers.accept.includes("application/json"))
  );
}

function isCloudinaryHostedUrl(url) {
  return typeof url === "string" && /(^https?:\/\/res\.cloudinary\.com\/)/i.test(url);
}

module.exports.renderProfile = (req, res) => {
  res.render("account/profile.ejs", { user: req.user });
};

module.exports.updateProfile = async (req, res) => {
  const { username, phone, bio } = req.body;
  const trimmedName = (username || "").trim();

  if (!trimmedName) {
    req.flash("error", "Name cannot be empty.");
    return res.redirect("/account/profile");
  }

  if (trimmedName !== req.user.username) {
    const existing = await User.findOne({
      username: trimmedName,
      _id: { $ne: req.user._id },
    });
    if (existing) {
      req.flash("error", "That display name is already taken. Please choose another.");
      return res.redirect("/account/profile");
    }
    req.user.username = trimmedName;
  }

  req.user.phone = (phone || "").trim().slice(0, 30);
  req.user.bio = (bio || "").trim().slice(0, 500);

  try {
    await req.user.save();
  } catch (err) {
    // Handle concurrent renames racing past the uniqueness check above.
    if (err && err.code === 11000) {
      req.flash("error", "That display name is already taken. Please choose another.");
      return res.redirect("/account/profile");
    }
    throw err;
  }
  req.flash("success", "Profile updated successfully!");
  res.redirect("/account/profile");
};

module.exports.uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, message: "Please choose an image to upload." });
    }

    if (!ALLOWED_AVATAR_MIME_TYPES.has(req.file.mimetype)) {
      return res.status(400).json({
        ok: false,
        message: "Only JPG, JPEG, PNG, and WEBP images are allowed.",
      });
    }

    if (req.file.size > MAX_AVATAR_SIZE_BYTES) {
      return res.status(400).json({
        ok: false,
        message: "Profile picture must be 5 MB or smaller.",
      });
    }

    // Ensure we are updating the authenticated user only
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ ok: false, message: "User not found." });
    }

    const previousAvatar = user.avatar || "";
    const previousFilename = user.avatarFilename || "";

    // Upload new avatar first (so we never lose old one on upload failure)
    const uploaded = await uploadBufferToCloudinary(req.file, {
      folder: PROFILE_AVATAR_FOLDER,
    });

    // Persist new avatar
    user.avatar = uploaded.url;
    user.avatarFilename = uploaded.filename;
    await user.save();

    // Delete old Cloudinary avatar only after DB save succeeds, and only if it was a managed upload
    const shouldDeleteOld =
      previousFilename &&
      previousFilename !== uploaded.filename &&
      isCloudinaryHostedUrl(previousAvatar);
    if (shouldDeleteOld) {
      await destroyCloudinaryByFilename(previousFilename);
    }

    return res.json({
      ok: true,
      message: "Profile picture updated successfully.",
      avatar: user.avatar,
      avatarFilename: user.avatarFilename,
    });
  } catch (err) {
    console.error("Avatar upload error:", err);
    const msg =
      err?.name === "TimeoutError" || err?.http_code === 499 || /timeout/i.test(err?.message || "")
        ? "Upload timed out. Please check your connection and try again."
        : "Could not upload profile picture. Please try again.";
    return res.status(500).json({ ok: false, message: msg });
  }
};

module.exports.removeAvatar = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ ok: false, message: "User not found." });
    }

    const previousAvatar = user.avatar || "";
    const previousFilename = user.avatarFilename || "";

    // Clear DB first to ensure UI consistency; then attempt Cloudinary cleanup.
    user.avatar = "";
    user.avatarFilename = "";
    await user.save();

    if (previousFilename && isCloudinaryHostedUrl(previousAvatar)) {
      try {
        await destroyCloudinaryByFilename(previousFilename);
      } catch (cleanupErr) {
        // Non-fatal: DB is already updated; log for follow-up.
        console.warn("Avatar cleanup failed after removal:", cleanupErr?.message || cleanupErr);
      }
    }

    return res.json({
      ok: true,
      message: "Profile picture removed.",
      avatar: "",
    });
  } catch (err) {
    console.error("Avatar remove error:", err);
    return res.status(500).json({ ok: false, message: "Could not remove profile picture. Please try again." });
  }
};

module.exports.renderSettings = (req, res) => {
  res.render("account/settings.ejs", { user: req.user });
};

module.exports.myReviews = async (req, res) => {
  const userReviews = await Review.find({ author: req.user._id }).sort({
    createdAt: -1,
  });
  const reviewIds = userReviews.map((r) => r._id);

  const listingsWithReviews = await Listing.find({
    reviews: { $in: reviewIds },
  }).select("title image location country reviews");

  const reviewToListing = new Map();
  for (const listing of listingsWithReviews) {
    for (const rId of listing.reviews) {
      reviewToListing.set(rId.toString(), listing);
    }
  }

  const enrichedReviews = userReviews.map((review) => ({
    review,
    listing: reviewToListing.get(review._id.toString()) || null,
  }));

  res.render("account/my-reviews.ejs", { reviews: enrichedReviews });
};

module.exports.renderBecomeHost = (req, res) => {
  if (req.user.isHost) {
    return res.redirect("/account/host-dashboard");
  }
  res.render("account/become-host.ejs", { user: req.user });
};

module.exports.activateHost = async (req, res) => {
  req.user.isHost = true;
  req.user.activeMode = "host";
  await req.user.save();

  req.flash(
    "success",
    "Hosting activated! You can now list properties and switch between Guest and Host modes anytime."
  );
  res.redirect("/listings/new");
};

module.exports.switchMode = async (req, res) => {
  const requestedMode = req.body.mode === "host" ? "host" : "guest";
  const wantsJson = req.xhr || req.headers.accept?.includes("application/json");

  if (requestedMode === "host" && !req.user.isHost) {
    if (wantsJson) {
      return res.status(403).json({
        ok: false,
        message: "Activate hosting first to switch to Host mode.",
        redirectUrl: "/account/become-host",
      });
    }
    req.flash("error", "Activate hosting first to switch to Host mode.");
    return res.redirect("/account/become-host");
  }

  req.user.activeMode = requestedMode;
  await req.user.save();

  const redirectUrl =
    requestedMode === "host" ? "/account/host-dashboard" : "/listings";

  req.flash(
    "success",
    requestedMode === "host"
      ? "Switched to Host mode."
      : "Switched to Guest mode."
  );

  if (wantsJson) {
    return res.json({ ok: true, activeMode: requestedMode, redirectUrl });
  }
  return res.redirect(redirectUrl);
};

module.exports.hostDashboard = async (req, res) => {
  const myListings = await Listing.find({ owner: req.user._id }).sort({
    createdAt: -1,
  });
  const listingIds = myListings.map((l) => l._id);

  const reservations = listingIds.length
    ? await Booking.find({ listing: { $in: listingIds } })
        .populate("listing", "title image")
        .populate("user", "username email")
        .sort({ createdAt: -1 })
    : [];

  const validReservations = reservations.filter((b) => b.listing && b.user);
  const totalBaseEarnings = validReservations.reduce(
    (sum, b) => sum + Number(b.totalPrice || 0),
    0
  );
  const totalRevenueWithGst = validReservations.reduce(
    (sum, b) => sum + Number(b.totalPriceWithGST || b.totalPrice * 1.18 || 0),
    0
  );

  res.render("account/host-dashboard.ejs", {
    listingsCount: myListings.length,
    reservationsCount: validReservations.length,
    totalBaseEarnings,
    totalRevenueWithGst,
    recentReservations: validReservations.slice(0, 5),
    recentListings: myListings.slice(0, 4),
  });
};

module.exports.myListings = async (req, res) => {
  const listings = await Listing.find({ owner: req.user._id }).sort({
    createdAt: -1,
  });
  res.render("account/my-listings.ejs", { listings });
};

module.exports.earnings = async (req, res) => {
  const myListings = await Listing.find({ owner: req.user._id }).select(
    "title price location country image"
  );
  const listingIds = myListings.map((l) => l._id);

  const bookings = listingIds.length
    ? await Booking.find({ listing: { $in: listingIds } })
        .populate("listing", "title")
        .populate("user", "username email")
        .sort({ createdAt: -1 })
    : [];

  const validBookings = bookings.filter((b) => b.listing && b.user);
  const totalBase = validBookings.reduce(
    (sum, b) => sum + Number(b.totalPrice || 0),
    0
  );
  const totalGst = validBookings.reduce(
    (sum, b) => sum + Number(b.gstAmount || b.totalPrice * 0.18 || 0),
    0
  );
  const totalWithGst = validBookings.reduce(
    (sum, b) => sum + Number(b.totalPriceWithGST || b.totalPrice * 1.18 || 0),
    0
  );

  res.render("account/earnings.ejs", {
    bookings: validBookings,
    totalBase,
    totalGst,
    totalWithGst,
  });
};
