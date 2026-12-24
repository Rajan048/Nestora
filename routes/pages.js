const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const pagesController = require("../controllers/pages.js");

// Health Check
router.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    application: "Nestora",
    message: "Server is running"
  });
});

// Support
router.get("/help-center", pagesController.helpCenter);
router.get(["/safety-information", "/safety"], pagesController.safetyInfo);
router.get("/cancellation-options", pagesController.cancellationOptions);
router.get("/terms", pagesController.terms);
router.get("/privacy", pagesController.privacy);

// Community
router.get(["/travel-blog", "/blog"], pagesController.blog);
router.get("/forums", pagesController.forums);
router.get("/invite-friends", pagesController.inviteFriends);

// Company
router.get("/about", pagesController.about);
router.get("/careers", pagesController.careers);
router
  .route("/contact")
  .get(pagesController.contactForm)
  .post(wrapAsync(pagesController.submitContact));

// Discover (real listings from MongoDB)
router.get(["/trending-stays", "/discover/trending"], wrapAsync(pagesController.discoverTrending));
router.get(["/beach-destinations", "/discover/beach"], wrapAsync(pagesController.discoverBeach));
router.get(["/mountains-ski", "/discover/mountains"], wrapAsync(pagesController.discoverMountains));

// Hosting
router.get("/start-hosting", pagesController.startHosting);
router.get("/host-resources", pagesController.hostResources);
router.get("/host-community", pagesController.hostCommunity);

module.exports = router;
