const Listing = require("../models/listing");
const User = require("../models/user");
const {
  uploadFilesParallel,
  destroyCloudinaryByFilename,
  cleanupUploadedImages,
} = require("../cloudConfig");
const {
  getEarliestListingDate,
  formatHostingDuration,
} = require("../utils/hostingDuration");
const { sanitizeAmenities } = require("../utils/amenities");
const {
  cleanText,
  applyListingLocationFields,
  stripBlankLocationFields,
  formatListingLocation,
} = require("../utils/listingLocation");

const MAX_IMAGES = 4;

function getListingImages(listing) {
  if (Array.isArray(listing.images) && listing.images.length > 0) {
    return listing.images;
  }
  if (listing.image && listing.image.url) {
    return [listing.image];
  }
  return [];
}

function formatUploadError(err) {
  const msg = (err && err.message) || "";
  if (
    err?.name === "TimeoutError" ||
    err?.http_code === 499 ||
    /timeout/i.test(msg)
  ) {
    return "Image upload timed out. Please check your internet connection or try smaller images.";
  }
  if (msg) {
    return `Could not upload images: ${msg}`;
  }
  return "Something went wrong while uploading images. Please try again.";
}

const ALLOWED_CATEGORIES = new Set([
  "trending",
  "rooms",
  "cities",
  "mountains",
  "castles",
  "pools",
  "camping",
  "farms",
  "arctic",
  "beach",
  "cabins",
  "urban",
  "historic",
  "lakeside"
]);

// INDEX ROUTE
module.exports.index = async (req, res) => {
  const { search, category } = req.query;
  let query = {};

  if (search && search.trim()) {
    const searchRegex = new RegExp(search.trim(), "i");
    query.$or = [
      { title: searchRegex },
      { address: searchRegex },
      { description: searchRegex },
      { nearbyPlaces: searchRegex }
    ];
  }

  const normalizedCategory = typeof category === "string" ? category.toLowerCase().trim() : "";
  if (normalizedCategory && normalizedCategory !== "all" && normalizedCategory !== "all stays" && ALLOWED_CATEGORIES.has(normalizedCategory)) {
    query.category = normalizedCategory;
  }

  const allListings = await Listing.find(query).populate("reviews");

  let wishlistIds = new Set();
  if (req.user && req.user._id) {
    const wishlistUser = await User.findById(req.user._id).select("wishlist");
    wishlistIds = new Set((wishlistUser?.wishlist || []).map((id) => id.toString()));
  }

  res.render("listings/index.ejs", {
    allListings,
    searchQuery: search || "",
    selectedCategory: normalizedCategory || "all",
    wishlistIds,
    formatListingLocation,
  });
};

// RENDER FORM
module.exports.renderNewForm = (req, res) => {
  res.render("listings/new.ejs");
};

// SHOW LISTING
module.exports.showListing = async (req, res) => {
  let { id } = req.params;
  const listing = await Listing.findById(id)
    .populate({
      path: "reviews",
      populate: { path: "author" },
    })
    .populate("owner", "username avatar");

  if (!listing) {
    req.flash("error", "Listing not found!");
    return res.redirect("/listings");
  }

  let hostingStartDate = null;
  let hostingDuration = null;

  if (listing.owner && listing.owner._id) {
    const ownerListings = await Listing.find({ owner: listing.owner._id }).select("createdAt");
    hostingStartDate = getEarliestListingDate(ownerListings);
    hostingDuration = formatHostingDuration(hostingStartDate);
  }

  const pendingBooking = {
    checkIn: typeof req.query.checkIn === "string" ? req.query.checkIn : "",
    checkOut: typeof req.query.checkOut === "string" ? req.query.checkOut : "",
    guests:
      req.query.guests && Number.parseInt(req.query.guests, 10) >= 1
        ? Number.parseInt(req.query.guests, 10)
        : 1,
  };

  const reviewCount = Array.isArray(listing.reviews) ? listing.reviews.length : 0;
  const avgRating =
    reviewCount > 0
      ? listing.reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount
      : null;

  // Only display valid, unique amenities actually stored on the listing document.
  const amenities = sanitizeAmenities(listing.amenities);

  let isWishlisted = false;
  if (req.user && req.user._id) {
    isWishlisted = await User.exists({ _id: req.user._id, wishlist: listing._id });
  }

  res.render("listings/show.ejs", {
    listing,
    hostingStartDate,
    hostingDuration,
    pendingBooking,
    reviewCount,
    avgRating,
    amenities,
    isWishlisted: Boolean(isWishlisted),
  });
};

// CREATE LISTING
module.exports.createListing = async (req, res) => {
  const filesToUpload = req.files || (req.file ? [req.file] : []);
  let uploadedImages = [];

  try {
    if (filesToUpload.length === 0) {
      req.flash("error", "Please upload at least 1 property image (maximum 4).");
      return res.redirect("/listings/new");
    }

    if (filesToUpload.length > MAX_IMAGES) {
      req.flash("error", "You can upload a maximum of 4 images per property.");
      return res.redirect("/listings/new");
    }

    const newListing = new Listing(req.body.listing);
    newListing.price = parseFloat(req.body.listing.price);
    newListing.owner = req.user._id;

    if (typeof req.body.listing.nearbyPlaces === "string") {
      newListing.nearbyPlaces = req.body.listing.nearbyPlaces
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
    }

    newListing.amenities = sanitizeAmenities(req.body.listing.amenities);

    // 🌍 Geocoding: Use lat/lon from form if provided, else geocode with bounded timeout
    const lat = req.body.listing.lat ? parseFloat(req.body.listing.lat) : null;
    const lon = req.body.listing.lon ? parseFloat(req.body.listing.lon) : null;

    if (
      lat !== null &&
      lon !== null &&
      !isNaN(lat) &&
      !isNaN(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180
    ) {
      newListing.geometry = {
        type: "Point",
        coordinates: [lon, lat],
      };
    } else {
      if (!newListing.address || newListing.address.trim() === "") {
        req.flash("error", "Select a valid location from suggestions");
        return res.redirect("/listings/new");
      }

      const geoResponse = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&accept-language=en&q=${encodeURIComponent(newListing.address)}`,
        {
          headers: {
            "User-Agent": "Nestora-App/1.0 (admin@nestora.com)",
          },
          signal: AbortSignal.timeout(6000),
        }
      );
      const geoData = await geoResponse.json();

      if (!Array.isArray(geoData) || geoData.length === 0) {
        req.flash("error", "Select a valid location from suggestions");
        return res.redirect("/listings/new");
      }

      newListing.geometry = {
        type: "Point",
        coordinates: [Number(geoData[0].lon), Number(geoData[0].lat)],
      };
    }

    // Ensure location, city, and country are saved even when the form only submits a combined address
    await applyListingLocationFields(newListing, req.body.listing, { isCreate: true });

    // Upload all images in parallel (auto-cleans partial uploads if any fails)
    uploadedImages = await uploadFilesParallel(filesToUpload);
    newListing.images = uploadedImages;
    newListing.image = uploadedImages[0];

    await newListing.save();

    if (!req.user.isHost) {
      req.user.isHost = true;
      req.user.activeMode = "host";
      await req.user.save();
    }

    req.flash("success", "Listing created successfully!");
    return res.redirect(`/listings/${newListing._id}`);
  } catch (err) {
    console.error("Create listing error:", err);
    await cleanupUploadedImages(uploadedImages);
    req.flash("error", formatUploadError(err));
    return res.redirect("/listings/new");
  }
};

// EDIT FORM
module.exports.renderEditForm = async (req, res) => {
  let { id } = req.params;
  const listing = await Listing.findById(id);

  if (!listing) {
    req.flash("error", "Listing not found!");
    return res.redirect("/listings");
  }

  const existingImages = getListingImages(listing);
  const amenities = sanitizeAmenities(listing.amenities);
  res.render("listings/edit.ejs", { listing, existingImages, amenities });
};

// UPDATE LISTING
module.exports.updateListing = async (req, res) => {
  const filesToUpload = req.files || (req.file ? [req.file] : []);
  let uploadedImages = [];

  try {
    let { id } = req.params;
    const listing = await Listing.findById(id);

    if (!listing) {
      req.flash("error", "Listing not found!");
      return res.redirect("/listings");
    }

    const currentImages = getListingImages(listing).map((img) => ({
      url: img.url,
      filename: img.filename || "",
    }));

    const rawDeletes = req.body.deleteImages;
    const deleteTargets = new Set(
      Array.isArray(rawDeletes) ? rawDeletes : rawDeletes ? [rawDeletes] : []
    );

    const remainingImages = [];
    const removedImages = [];
    for (const img of currentImages) {
      const key = img.filename || img.url;
      if (deleteTargets.has(key)) {
        removedImages.push(img);
      } else {
        remainingImages.push(img);
      }
    }

    const finalCount = remainingImages.length + filesToUpload.length;
    if (finalCount > MAX_IMAGES) {
      req.flash(
        "error",
        `Maximum ${MAX_IMAGES} images allowed per property. Please remove some existing images first.`
      );
      return res.redirect(`/listings/${id}/edit`);
    }

    if (finalCount === 0) {
      req.flash("error", "A property must have at least 1 image.");
      return res.redirect(`/listings/${id}/edit`);
    }

    const previousAddress = cleanText(listing.address);
    const submittedAddress = cleanText(req.body.listing.address);
    const addressChanged = Boolean(submittedAddress && submittedAddress !== previousAddress);

    listing.set(stripBlankLocationFields(req.body.listing));

    if (typeof req.body.listing.nearbyPlaces === "string") {
      listing.nearbyPlaces = req.body.listing.nearbyPlaces
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
    }

    listing.amenities = sanitizeAmenities(req.body.listing.amenities);

    // Upload new images in parallel before deleting old images
    uploadedImages = await uploadFilesParallel(filesToUpload);

    listing.images = [...remainingImages, ...uploadedImages];
    listing.image = listing.images[0];

    // Re-Geocode if Address Changed or if lat/lon provided
    const lat = req.body.listing.lat ? parseFloat(req.body.listing.lat) : null;
    const lon = req.body.listing.lon ? parseFloat(req.body.listing.lon) : null;

    if (
      lat !== null &&
      lon !== null &&
      !isNaN(lat) &&
      !isNaN(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180
    ) {
      listing.geometry = {
        type: "Point",
        coordinates: [lon, lat],
      };
    } else if (
      req.body.listing.address &&
      req.body.listing.address !== listing.address
    ) {
      try {
        const geoResponse = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&accept-language=en&q=${encodeURIComponent(req.body.listing.address)}`,
          {
            headers: {
              "User-Agent": "Nestora-App/1.0 (admin@nestora.com)",
            },
            signal: AbortSignal.timeout(6000),
          }
        );
        const geoData = await geoResponse.json();
        if (Array.isArray(geoData) && geoData.length > 0) {
          listing.geometry = {
            type: "Point",
            coordinates: [Number(geoData[0].lon), Number(geoData[0].lat)],
          };
        }
      } catch (err) {
        console.error("Error geocoding address:", err);
      }
    }

    // Preserve unchanged location values; derive missing ones if needed
    await applyListingLocationFields(listing, req.body.listing, {
      isCreate: false,
      addressChanged,
    });

    await listing.save();

    // Only delete removed images from Cloudinary AFTER the DB save succeeds
    await Promise.all(
      removedImages
        .filter((img) => img.filename)
        .map((img) => destroyCloudinaryByFilename(img.filename))
    );

    req.flash("success", "Listing updated successfully!");
    return res.redirect(`/listings/${id}`);
  } catch (err) {
    console.error("Error updating listing:", err);
    await cleanupUploadedImages(uploadedImages);
    req.flash("error", formatUploadError(err));
    return res.redirect(`/listings/${req.params.id}/edit`);
  }
};

// DELETE LISTING
module.exports.destroyListing = async (req, res) => {
  const wantsJson =
    req.xhr ||
    req.headers.accept?.includes("application/json") ||
    req.is("application/json");

  try {
    let { id } = req.params;
    const listing = await Listing.findById(id);

    if (!listing) {
      if (wantsJson) {
        return res.status(404).json({ ok: false, message: "Listing not found!" });
      }
      req.flash("error", "Listing not found!");
      return res.redirect("/listings");
    }

    // Delete all images from cloudinary if they exist
    const allImages = getListingImages(listing);
    const filenames = new Set(allImages.map((img) => img.filename).filter(Boolean));
    if (listing.image && listing.image.filename) {
      filenames.add(listing.image.filename);
    }
    await Promise.all([...filenames].map((fn) => destroyCloudinaryByFilename(fn)));

    await Listing.findByIdAndDelete(id);

    if (wantsJson) {
      return res.json({
        ok: true,
        listingId: id,
        message: "Listing deleted successfully.",
      });
    }

    req.flash("success", "Listing deleted successfully.");
    return res.redirect("/listings");
  } catch (err) {
    console.error("Error deleting listing:", err);
    if (wantsJson) {
      return res.status(500).json({
        ok: false,
        message: "Something went wrong while deleting the listing!",
      });
    }
    req.flash("error", "Something went wrong while deleting the listing!");
    return res.redirect("/listings");
  }
};
