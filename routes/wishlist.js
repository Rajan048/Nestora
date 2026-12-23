const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const { isLoggedIn } = require("../authMiddleware.js");
const wishlistController = require("../controllers/wishlist.js");

// Page (requires auth)
router.get("/", isLoggedIn, wrapAsync(wishlistController.renderWishlist));

// Gate for logged-out heart clicks (redirect -> login with flash + return URL)
router.get("/:listingId", wrapAsync(wishlistController.wishlistGate));

// Authenticated actions (AJAX + progressive enhancement)
router.post("/:listingId/toggle", isLoggedIn, wrapAsync(wishlistController.toggleWishlist));
router.post("/:listingId", isLoggedIn, wrapAsync(wishlistController.addToWishlist));
router.delete("/:listingId", isLoggedIn, wrapAsync(wishlistController.removeFromWishlist));

module.exports = router;
