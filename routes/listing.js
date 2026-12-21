const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const { isLoggedIn, isOwner, validateListing } = require("../authMiddleware.js");
const listingController = require("../controllers/listings.js");
const multer = require("multer");

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB per image
const MAX_IMAGES = 4;

// Buffer files in memory so validation runs BEFORE uploading to Cloudinary,
// and multiple images upload in parallel with explicit timeouts & cleanup.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: MAX_IMAGES,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error("Only JPG, JPEG, PNG, and WEBP images are allowed.");
      err.code = "INVALID_FILE_TYPE";
      return cb(err, false);
    }
    cb(null, true);
  },
});

function handleListingImagesUpload(req, res, next) {
  upload.array("listing[images]", MAX_IMAGES)(req, res, (err) => {
    if (!err) return next();

    let message = "Error processing uploaded images.";
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        message = "Each image must be 5 MB or smaller.";
      } else if (
        err.code === "LIMIT_FILE_COUNT" ||
        err.code === "LIMIT_UNEXPECTED_FILE"
      ) {
        message = "You can upload a maximum of 4 images per property.";
      } else {
        message = err.message;
      }
    } else if (err.message) {
      message = err.message;
    }

    req.flash("error", message);
    const redirectTo = req.params.id
      ? `/listings/${req.params.id}/edit`
      : "/listings/new";
    return res.redirect(redirectTo);
  });
}

// INDEX + CREATE ROUTES (combined)
router
  .route("/")
  .get(wrapAsync(listingController.index))
  .post(
    isLoggedIn,
    handleListingImagesUpload,
    validateListing,
    wrapAsync(listingController.createListing)
  );

// NEW ROUTE
router.get("/new", isLoggedIn, listingController.renderNewForm);

// SHOW + UPDATE + DELETE ROUTES (combined)
router
  .route("/:id")
  .get(wrapAsync(listingController.showListing))
  .put(
    isLoggedIn,
    isOwner,
    handleListingImagesUpload,
    validateListing,
    wrapAsync(listingController.updateListing)
  )
  .delete(isLoggedIn, isOwner, wrapAsync(listingController.destroyListing));

// EDIT ROUTE
router.get(
  "/:id/edit",
  isLoggedIn,
  isOwner,
  wrapAsync(listingController.renderEditForm)
);

module.exports = router;
