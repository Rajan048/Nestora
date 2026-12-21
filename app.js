if (process.env.NODE_ENV != "production") {
  require("dotenv").config();
}

// console.log(process.env.SECRET);

const express = require("express");
const app = express();
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const ExpressError = require("./utils/ExpressError.js");
const Review = require("./models/review.js");
const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const flash = require("connect-flash");
const passport = require("passport");
const localStrategy = require("passport-local");
const User = require("./models/user.js");

const listingRouter = require("./routes/listing.js");
const reviewRouter = require("./routes/review.js");
const userRouter = require("./routes/user.js");

// const dbUrl = "mongodb://127.0.0.1:27017/nestora";
const dbUrl = process.env.ATLASDB_URL || "mongodb://127.0.0.1:27017/nestora";
main()
  .then(() => {
    console.log("Connected to db");
  })
  .catch((err) => console.log(err));

async function main() {
  mongoose.set("debug", true);
  await mongoose.connect(dbUrl);
}

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride("_method"));
app.engine("ejs", ejsMate);
app.use(express.static(path.join(__dirname, "/public")));
app.use(
  "/vendor/emailjs",
  express.static(path.join(__dirname, "node_modules/@emailjs/browser/dist"))
);

app.get(["/favicon.ico", "/images/favicon.svg"], (req, res) => {
  res.status(204).end();
});

// Prevent ERR_HTTP_HEADERS_SENT crash if headers are already sent before async view render completes
app.use((req, res, next) => {
  const origRender = res.render.bind(res);
  res.render = function (view, options, callback) {
    if (typeof options === "function") {
      callback = options;
      options = {};
    }
    if (callback) {
      return origRender(view, options, callback);
    }
    return origRender(view, options, (err, html) => {
      if (res.headersSent) return;
      if (err) return next(err);
      res.send(html);
    });
  };
  next();
});


const store = MongoStore.create({
  mongoUrl: dbUrl,
  crypto: {
    secret: process.env.SECRET,
  },
  touchAfter: 24 * 3600, // reduce session update frequency
});

store.on("error", (err) => {
  console.log("ERROR IN MONGO SESSION STORE", err);
});

const sessionOptions = {
  store,
  secret: process.env.SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "lax",
  },
};

// app.get("/", (req, res) => {
//   res.send("Hi, I am Root.");
// });

app.get("/", (req, res) => {
  res.redirect("/listings");
});


app.use(session(sessionOptions));
app.use(flash());

app.use(passport.initialize());
app.use(passport.session());
passport.use(new localStrategy(User.authenticate()));

passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

app.use((req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  res.locals.currUser = req.user;
  res.locals.activeMode =
    req.user && req.user.isHost && req.user.activeMode === "host"
      ? "host"
      : "guest";
  res.locals.firebaseConfig = {
    apiKey: process.env.FIREBASE_API_KEY || "",
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || "",
    projectId: process.env.FIREBASE_PROJECT_ID || "",
    appId: process.env.FIREBASE_APP_ID || "",
  };
  next();
});

app.use("/listings", listingRouter);
app.use("/listings/:id/reviews", reviewRouter);

const bookingRoutes = require("./routes/bookings");
app.use("/bookings", bookingRoutes);

const accountRoutes = require("./routes/account");
app.use("/account", accountRoutes);

const pagesRoutes = require("./routes/pages");
app.use("/", pagesRoutes);

app.use("/", userRouter);

// CATCH ROUTES FOR UNDEFINED PATHS
app.use((req, res, next) => {
  next(new ExpressError(404, "Page Not Found"));
});

// HANDLING MIDDLEWARE
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  let { statusCode = 500, message = "Something went wrong!" } = err;
  res.status(statusCode).render("error.ejs", { message });
});

const port = 8080;
app.listen(port, () => {
  console.log(`Server is listening on port ${port}`);
});
