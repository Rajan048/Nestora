const Listing = require("../models/listing");
const { cloudinary } = require("../cloudConfig");

// INDEX ROUTE
module.exports.index = async (req, res) => {
  const { search } = req.query;
  let allListings;

  if (search) {
    allListings = await Listing.find({
      $or: [
        { title: { $regex: search, $options: "i" } },
        { address: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { nearbyPlaces: { $regex: search, $options: "i" } }
      ]
    });
  } else {
    allListings = await Listing.find({});
  }

  res.render("listings/index.ejs", { allListings, searchQuery: search || "" });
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
    .populate("owner");

  if (!listing) {
    req.flash("error", "Listing not found!");
    return res.redirect("/listings");
  }

  res.render("listings/show.ejs", { listing });
};

// CREATE LISTING
module.exports.createListing = async (req, res) => {
  try {
    if (!req.file) {
      req.flash("error", "Please upload an image");
      return res.redirect("/listings/new");
    }

    const newListing = new Listing(req.body.listing);

    newListing.price = parseFloat(req.body.listing.price);
    newListing.owner = req.user._id;
    newListing.image = { url: req.file.path, filename: req.file.filename };

    if (typeof req.body.listing.nearbyPlaces === "string") {
      newListing.nearbyPlaces = req.body.listing.nearbyPlaces
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
    }

    // 🌍 Geocoding: Use lat/lon from form if provided, else geocode by address
    const lat = req.body.listing.lat ? parseFloat(req.body.listing.lat) : null;
    const lon = req.body.listing.lon ? parseFloat(req.body.listing.lon) : null;

    if (lat && lon && !isNaN(lat) && !isNaN(lon) && 
        lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      // Use coordinates from form (selected from map)
      newListing.geometry = {
        type: "Point",
        coordinates: [lon, lat] // [longitude, latitude]
      };
    } else {
      // Fallback to geocoding by address
      if (!newListing.address || newListing.address.trim() === "") {
        req.flash("error", "Select a valid location from suggestions");
        return res.redirect("/listings/new");
      }

      const geoResponse = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&accept-language=en&q=${encodeURIComponent(newListing.address)}`,
        {
          headers: {
            'User-Agent': 'Nestora-App/1.0 (admin@nestora.com)'
          }
        }
      );
      const geoData = await geoResponse.json();

      if (geoData.length === 0) {
        req.flash("error", "Select a valid location from suggestions");
        return res.redirect("/listings/new");
      }

      newListing.geometry = {
        type: "Point",
        coordinates: [Number(geoData[0].lon), Number(geoData[0].lat)]
      };
    }

    await newListing.save();

    if (!req.user.isHost) {
      req.user.isHost = true;
      req.user.activeMode = "host";
      await req.user.save();
    }

    req.flash("success", "Listing created successfully!");
    res.redirect("/listings");

  } catch (err) {
    console.error(err);
    req.flash("error", "Something went wrong!");
    res.redirect("/listings/new");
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

  let originalImageUrl = listing.image.url.replace("/upload", "/upload/h_300,w_250");
  res.render("listings/edit.ejs", { listing, originalImageUrl });
};

// UPDATE LISTING
module.exports.updateListing = async (req, res) => {
  try {
    let { id } = req.params;
    const listing = await Listing.findById(id);

    if (!listing) {
      req.flash("error", "Listing not found!");
      return res.redirect("/listings");
    }

    listing.set(req.body.listing);

    if (typeof req.body.listing.nearbyPlaces === "string") {
      listing.nearbyPlaces = req.body.listing.nearbyPlaces
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
    }

    if (req.file) {
      // Only delete old image if it exists and has a filename
      if (listing.image && listing.image.filename) {
        try {
          await cloudinary.uploader.destroy(listing.image.filename);
        } catch (err) {
          console.warn("Error deleting old image:", err);
        }
      }
      listing.image = { url: req.file.path, filename: req.file.filename };
    }

    // Re-Geocode if Address Changed or if lat/lon provided
    const lat = req.body.listing.lat ? parseFloat(req.body.listing.lat) : null;
    const lon = req.body.listing.lon ? parseFloat(req.body.listing.lon) : null;

    if (lat && lon && !isNaN(lat) && !isNaN(lon) && 
        lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      // Use coordinates from form (selected from map)
      listing.geometry = {
        type: "Point",
        coordinates: [lon, lat] // [longitude, latitude]
      };
    } else if (req.body.listing.address && req.body.listing.address !== listing.address) {
      // Geocode by address if address changed
      try {
        const geoResponse = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&accept-language=en&q=${encodeURIComponent(req.body.listing.address)}`,
          {
            headers: {
              'User-Agent': 'Nestora-App/1.0 (admin@nestora.com)'
            }
          }
        );
        const geoData = await geoResponse.json();

        if (geoData.length > 0) {
          listing.geometry = {
            type: "Point",
            coordinates: [Number(geoData[0].lon), Number(geoData[0].lat)]
          };
        } else {
          console.warn(`⚠️ Geocoding failed for address: ${req.body.listing.address}. Keeping existing coordinates.`);
        }
      } catch (err) {
        console.error("Error geocoding address:", err);
        // Keep existing coordinates if geocoding fails
      }
    }

    await listing.save();
    req.flash("success", "Listing updated successfully!");
    res.redirect(`/listings/${id}`);
  } catch (err) {
    console.error("Error updating listing:", err);
    req.flash("error", "Something went wrong while updating the listing!");
    res.redirect(`/listings/${req.params.id}/edit`);
  }
};

// DELETE LISTING
module.exports.destroyListing = async (req, res) => {
  try {
    let { id } = req.params;
    const listing = await Listing.findById(id);

    if (!listing) {
      req.flash("error", "Listing not found!");
      return res.redirect("/listings");
    }

    // Delete image from cloudinary if it exists
    if (listing.image && listing.image.filename) {
      try {
        await cloudinary.uploader.destroy(listing.image.filename);
      } catch (err) {
        console.warn("Error deleting image from cloudinary:", err);
        // Continue with listing deletion even if image deletion fails
      }
    }

    await Listing.findByIdAndDelete(id);

    req.flash("success", "Listing deleted!");
    res.redirect("/listings");
  } catch (err) {
    console.error("Error deleting listing:", err);
    req.flash("error", "Something went wrong while deleting the listing!");
    res.redirect("/listings");
  }
};
