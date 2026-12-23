const express = require("express");
const router = express.Router();
const multer = require("multer");
const wrapAsync = require("../utils/wrapAsync.js");
const { isLoggedIn, isHost } = require("../authMiddleware.js");
const accountController = require("../controllers/account.js");

const ALLOWED_AVATAR_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_SIZE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_AVATAR_MIME_TYPES.has(file.mimetype)) {
      const err = new Error("Only JPG, JPEG, PNG, and WEBP images are allowed.");
      err.code = "INVALID_FILE_TYPE";
      return cb(err, false);
    }
    cb(null, true);
  },
});

function handleAvatarUpload(req, res, next) {
  avatarUpload.single("avatar")(req, res, (err) => {
    if (!err) return next();

    let message = "Could not upload profile picture.";
    let status = 400;
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        message = "Profile picture must be 5 MB or smaller.";
      } else {
        message = err.message || message;
      }
    } else if (err.message) {
      message = err.message;
    } else {
      status = 500;
    }

    return res.status(status).json({ ok: false, message });
  });
}

// Account & Guest routes
router
  .route("/profile")
  .get(isLoggedIn, wrapAsync(accountController.renderProfile))
  .post(isLoggedIn, wrapAsync(accountController.updateProfile));

router.post(
  "/profile/avatar",
  isLoggedIn,
  handleAvatarUpload,
  wrapAsync(accountController.uploadAvatar)
);

router.delete(
  "/profile/avatar",
  isLoggedIn,
  wrapAsync(accountController.removeAvatar)
);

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
