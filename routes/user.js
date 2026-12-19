const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const userController = require("../controllers/users.js");

router.get("/signup", userController.renderSignupForm);
router.get("/login", userController.renderLoginForm);

router.post("/auth/firebase", wrapAsync(userController.firebaseAuth));

router.get("/logout", userController.logout);
router.post("/logout", userController.logout);

module.exports = router;
