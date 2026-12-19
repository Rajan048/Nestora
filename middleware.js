const Listing = require("./models/listing");
const Review = require("./models/review");
const ExpressError = require("./utils/ExpressError.js");
const {listingSchema, reviewSchema} = require("./schema.js");


module.exports.isLoggedIn = (req, res, next) => {
    if(!req.isAuthenticated()){
        req.session.redirectUrl = req.originalUrl;
        req.flash("error", "you must be logged in to create listing!");
        return res.redirect("/login");
    }
    next();
};


module.exports.saveRedirectUrl = (req, res, next) =>{
    if(req.session.redirectUrl){
        res.locals.redirectUrl = req.session.redirectUrl;
    }
    next();
};



module.exports.isOwner = async(req, res, next) =>{
    let { id } = req.params;
    let listing = await Listing.findById(id);
    
    if (!listing) {
        req.flash("error", "Listing not found!");
        return res.redirect("/listings");
    }
    
    if (!res.locals.currUser) {
        req.flash("error", "You must be logged in to perform this action.");
        return res.redirect("/login");
    }
    
    if(!listing.owner.equals(res.locals.currUser._id)){
        req.flash("error", "You are not the owner of this listing.");
        return res.redirect(`/listings/${id}`);
    }
    next();
};

module.exports.validateListing = (req, res, next) => {
  let {error} = listingSchema.validate(req.body, { abortEarly: false, allowUnknown: true, convert: true });
  if (error) {
    let errMsg = error.details.map(el => el.message).join(", ");
    req.flash("error", errMsg);
    return res.redirect("/listings/new");
  }
  else{
    next();
  }
}

module.exports.validateReview = (req, res, next) => {
  let {error} = reviewSchema.validate(req.body);
  if (error) {
    let errMsg = error.details.map(el => el.message).join(",");
    throw new ExpressError(400, errMsg);
  }
  else{
    next();
  }
}

module.exports.isReviewAuthor = async(req, res, next) =>{
    let { id, reviewId } = req.params;
    let review = await Review.findById(reviewId);
    
    if (!review) {
        req.flash("error", "Review not found!");
        return res.redirect(`/listings/${id}`);
    }
    
    if (!res.locals.currUser) {
        req.flash("error", "You must be logged in to perform this action.");
        return res.redirect("/login");
    }
    
    if(!review.author.equals(res.locals.currUser._id)){
        req.flash("error", "You are not the author of the review.");
        return res.redirect(`/listings/${id}`);
    }
    next();
}

module.exports.isAdmin = (req, res, next) => {
    if(!req.isAuthenticated()){
        req.flash("error", "You must be logged in to access this page!");
        return res.redirect("/login");
    }
    // Check if user is admin (either has isAdmin flag or is the original admin username)
    if(!req.user.isAdmin && req.user.username !== "nestora_admin"){
        req.flash("error", "You do not have permission to access this page.");
        return res.redirect("/listings");
    }
    next();
};

module.exports.isHost = async (req, res, next) => {
    if (!req.isAuthenticated()) {
        req.session.redirectUrl = req.originalUrl;
        req.flash("error", "You must be logged in to access host features!");
        return res.redirect("/login");
    }
    if (!req.user.isHost) {
        // Backward compatibility: if user already owns listings, promote to host
        const ownsListing = await Listing.exists({ owner: req.user._id });
        if (ownsListing) {
            req.user.isHost = true;
            await req.user.save();
            return next();
        }
        req.flash("error", "Activate hosting first to access Host Dashboard and Listings.");
        return res.redirect("/account/become-host");
    }
    next();
};