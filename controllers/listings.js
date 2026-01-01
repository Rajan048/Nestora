const Listing = require("../models/listing");
const { cloudinary } = require("../cloudConfig");
module.exports.index = async (req, res) => {
  const { search } = req.query;
  let allListings;
  
  if (search) {
    // Search in title, location, city, country, and description fields (case-insensitive)
    allListings = await Listing.find({
      $or: [
        { title: { $regex: search, $options: "i" } },
        { location: { $regex: search, $options: "i" } },
        { city: { $regex: search, $options: "i" } },
        { country: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { nearbyPlaces: { $regex: search, $options: "i" } }
      ]
    });
  } else {
    allListings = await Listing.find({});
  }
  
  res.render("listings/index.ejs", { allListings, searchQuery: search || "" });
};

module.exports.renderNewForm = (req, res) => {
  res.render("listings/new.ejs");
}

module.exports.showListing = async (req, res, next) => {
  let { id } = req.params;
  const listing = await Listing.findById(id)
    .populate({
      path: "reviews",
      populate: {
        path: "author",
      },
    })
    .populate("owner");
  if (!listing) {
    req.flash("error", "Listing you requested for doesn't exists!!");
    return res.redirect("/listings");
  }
  res.render("listings/show.ejs", { listing });
};

module.exports.createListing = async (req, res, next) => {
  try {
    console.log("[createListing] req.body:", req.body);
    console.log("[createListing] req.file:", req.file);
    if (!req.file) {
      req.flash("error", "Please upload an image for the listing");
      return res.redirect("/listings/new");
    }

    let url = req.file.path;
    let filename = req.file.filename;
    const newListing = new Listing(req.body.listing);
    
    // Ensure price is a number
    if (req.body.listing.price) {
      newListing.price = parseFloat(req.body.listing.price);
    }
    
    // Parse nearby places from comma-separated string
    if (req.body.listing.nearbyPlaces && typeof req.body.listing.nearbyPlaces === 'string') {
      newListing.nearbyPlaces = req.body.listing.nearbyPlaces
        .split(',')
        .map(place => place.trim())
        .filter(place => place.length > 0);
    }
    
    newListing.owner = req.user._id;
    newListing.image = {url, filename};
    await newListing.save();
    req.flash("success", "New Listing Created!");
    res.redirect("/listings");
  } catch (err) {
    console.error("Error creating listing:", err);
    req.flash("error", err.message || "Error creating listing. Please try again.");
    res.redirect("/listings/new");
  }
};


module.exports.renderEditForm = async (req, res)=>{
    let { id } = req.params;
    const listing = await Listing.findById(id);
    if (!listing) {
      req.flash("error", "Listing you requested for doesn't exists!!");
      return res.redirect("/listings");
    }
    let originalImageUrl = listing.image.url;
    originalImageUrl = originalImageUrl.replace("/upload", "/upload/h_300,w_250");
    res.render("listings/edit.ejs", {listing, originalImageUrl});
};

module.exports.updateListing = async (req, res) => {
  let { id } = req.params;

  let listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Listing not found!");
    return res.redirect("/listings");
  }

  // Update text fields
  listing.set(req.body.listing);

  // Parse nearby places as array
  if (req.body.listing.nearbyPlaces) {
    listing.nearbyPlaces = req.body.listing.nearbyPlaces
      .split(',')
      .map(place => place.trim())
      .filter(place => place.length > 0);
  }

  // If a new image file uploaded
  if (req.file) {
    // Delete old image from Cloudinary
    if (listing.image && listing.image.filename) {
      await cloudinary.uploader.destroy(listing.image.filename);
      console.log("🗑 Deleted Old Cloudinary Image:", listing.image.filename);
    }

    // Save new image info
    listing.image = {
      url: req.file.path,
      filename: req.file.filename,
    };
  }

  await listing.save();
  req.flash("success", "Listing Updated Successfully!");
  res.redirect(`/listings/${id}`);
};


module.exports.destroyListing = async (req, res) => {
  let { id } = req.params;
  const listing = await Listing.findById(id);

  if (!listing) {
    req.flash("error", "Listing not found!");
    return res.redirect("/listings");
  }

  // Delete image from Cloudinary before DB deletion
  if (listing.image && listing.image.filename) {
    await cloudinary.uploader.destroy(listing.image.filename);
    console.log("🗑 Deleted Cloudinary Image:", listing.image.filename);
  }

  await Listing.findByIdAndDelete(id);

  req.flash("success", "Listing Deleted!");
  res.redirect("/listings");
};
