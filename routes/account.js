const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const { isLoggedIn, isHost } = require("../authMiddleware.js");
const accountController = require("../controllers/account.js");

// Account & Guest routes
router
  .route("/profile")
  .get(isLoggedIn, wrapAsync(accountController.renderProfile))
  .post(isLoggedIn, wrapAsync(accountController.updateProfile));

router.get("/settings", isLoggedIn, accountController.renderSettings);
router.get("/my-reviews", isLoggedIn, wrapAsync(accountController.myReviews));

// Become a Host & Mode Switching
router
  .route("/become-host")
  .get(isLoggedIn, accountController.renderBecomeHost)
  .post(isLoggedIn, wrapAsync(accountController.activateHost));

router.post("/switch-mode", isLoggedIn, wrapAsync(accountController.switchMode));

// Host-only routes (protected by isLoggedIn + isHost)
router.get(
  "/host-dashboard",
  isLoggedIn,
  isHost,
  wrapAsync(accountController.hostDashboard)
);
router.get(
  "/my-listings",
  isLoggedIn,
  isHost,
  wrapAsync(accountController.myListings)
);
router.get(
  "/earnings",
  isLoggedIn,
  isHost,
  wrapAsync(accountController.earnings)
);

module.exports = router;
