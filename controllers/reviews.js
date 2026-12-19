const Listing = require("../models/listing");
const Review = require("../models/review");

module.exports.createReview = async(req, res)=>{
  try {
    console.log("DIAGNOSTIC: Attempting to create review for listing ID:", req.params.id);
    let newReview = new Review(req.body.review);
    newReview.author = req.user._id;
    
    console.log("DIAGNOSTIC: Saving new review...");
    await newReview.save();
    console.log("DIAGNOSTIC: Review saved. Updating listing with ID:", req.params.id);
    
    // Directly push review ID to listing using findByIdAndUpdate to bypass all schema validations
    const updatedListing = await Listing.findByIdAndUpdate(req.params.id, { $push: { reviews: newReview._id } });
    
    if (!updatedListing) {
      console.error("DIAGNOSTIC: Listing not found during update!");
      throw new Error("Listing not found");
    }
    
    console.log("DIAGNOSTIC: Listing updated successfully.");
    req.flash("success", "New Review Created!");
    res.redirect(`/listings/${req.params.id}`);
  } catch (err) {
    console.error("DIAGNOSTIC CAUGHT ERROR:", err.name, "-", err.message);
    if (err.errors) {
       console.error("DIAGNOSTIC VALIDATION ERRORS:", Object.keys(err.errors));
    }
    throw err; // Re-throw to let the error handler show it
  }
};

module.exports.destroyReview = async(req, res)=>{
  let {id, reviewId} = req.params;
  await Listing.findByIdAndUpdate(id, {$pull: {reviews: reviewId}});
  await Review.findByIdAndDelete(reviewId);
  req.flash("success", "Review Deleted!");

  res.redirect(`/listings/${id}`);
};