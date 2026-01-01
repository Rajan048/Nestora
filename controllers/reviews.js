const Listing = require("../models/listing");
const Review = require("../models/review");

module.exports.createReview = async(req, res)=>{
  console.log(req.params.id);
  let listing = await Listing.findById(req.params.id);
  
  // Normalize category before saving to avoid validation errors
  if (listing.category) {
    const normalized = String(listing.category).toLowerCase().trim();
    const categoryMap = {
      "trending": "trending",
      "rooms": "rooms",
      "iconic cities": "cities",
      "cities": "cities",
      "mountains": "mountains",
      "castles": "castles",
      "amazing pools": "pools",
      "pools": "pools",
      "camping": "camping",
      "farms": "farms",
      "arctic": "arctic",
      "beachfront": "beach",
      "beach": "beach",
      "cabins": "cabins",
      "urban stays": "urban",
      "urban": "urban",
      "historic": "historic",
      "lakeside": "lakeside"
    };
    listing.category = categoryMap[normalized] || "trending";
  } else {
    listing.category = "trending";
  }
  
  let newReview = new Review(req.body.review);
  newReview.author = req.user._id;
  listing.reviews.push(newReview);
  await newReview.save();
  await listing.save({ validateBeforeSave: true });
  req.flash("success", "New Review Created!");

  res.redirect(`/listings/${listing._id}`);
};

module.exports.destroyReview = async(req, res)=>{
  let {id, reviewId} = req.params;
  await Listing.findByIdAndUpdate(id, {$pull: {reviews: reviewId}});
  await Review.findByIdAndDelete(reviewId);
  req.flash("success", "Review Deleted!");

  res.redirect(`/listings/${id}`);
};