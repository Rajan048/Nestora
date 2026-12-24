if (process.env.NODE_ENV !== "production") {
  require("dotenv").config();
}

const express = require("express");
const app = express();
const mongoose = require("mongoose");
const path = require("path");
const crypto = require("crypto");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const ExpressError = require("./utils/ExpressError.js");
const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const flash = require("connect-flash");
const passport = require("passport");
const localStrategy = require("passport-local");
const User = require("./models/user.js");

const listingRouter = require("./routes/listing.js");
const reviewRouter = require("./routes/review.js");
const bookingRoutes = require("./routes/bookings");
const accountRoutes = require("./routes/account");
const wishlistRoutes = require("./routes/wishlist");
const pagesRoutes = require("./routes/pages");
const userRouter = require("./routes/user.js");

const isProduction = process.env.NODE_ENV === "production";
const dbUrl =
  process.env.ATLASDB_URL ||
  (isProduction ? "" : "mongodb://127.0.0.1:27017/nestora");
const sessionSecret = process.env.SECRET;

if (isProduction) {
  if (!dbUrl) {
    console.error("FATAL: ATLASDB_URL environment variable is not set in production.");
  }
  if (!sessionSecret) {
    console.error("FATAL: SECRET environment variable is not set in production.");
  }
}

// Reuse MongoDB connection across serverless invocations
async function connectToDatabase() {
  if (!dbUrl) {
    throw new ExpressError(500, "Database connection is not configured.");
  }
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (!global.__nestoraMongoosePromise) {
    if (!isProduction) {
      mongoose.set("debug", true);
    }
    global.__nestoraMongoosePromise = mongoose
      .connect(dbUrl, {
        serverSelectionTimeoutMS: 10000,
      })
      .then((conn) => {
        console.log("Connected to db");
        return conn;
      })
      .catch((err) => {
        global.__nestoraMongoosePromise = null;
        throw err;
      });
  }
  return global.__nestoraMongoosePromise;
}

if (dbUrl) {
  connectToDatabase().catch((err) =>
    console.error("Initial MongoDB connection error:", err.message)
  );
}

// Trust Vercel / reverse-proxy headers for secure HTTPS cookies
app.set("trust proxy", 1);

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride("_method"));
app.engine("ejs", ejsMate);
app.use(express.static(path.join(__dirname, "public")));
app.use(
  "/vendor/emailjs",
  express.static(path.join(__dirname, "node_modules/@emailjs/browser/dist"))
);

app.get("/favicon.ico", (req, res) => {
  res.status(204).end();
});

const { AMENITY_CATEGORIES, getAmenityIcon } = require("./utils/amenities");
const { formatListingLocation } = require("./utils/listingLocation");

// Initialize safe view locals before DB/session middleware so error.ejs never fails with ReferenceError
app.use((req, res, next) => {
  res.locals.success = [];
  res.locals.error = [];
  res.locals.currUser = null;
  res.locals.activeMode = "guest";
  res.locals.AMENITY_CATEGORIES = AMENITY_CATEGORIES;
  res.locals.getAmenityIcon = getAmenityIcon;
  res.locals.formatListingLocation = formatListingLocation;
  res.locals.firebaseConfig = {
    apiKey: process.env.FIREBASE_API_KEY || "",
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || "",
    projectId: process.env.FIREBASE_PROJECT_ID || "",
    appId: process.env.FIREBASE_APP_ID || "",
  };
  next();
});

// Ensure MongoDB connection is ready before handling dynamic requests
app.use(async (req, res, next) => {
  try {
    await connectToDatabase();
    return next();
  } catch (err) {
    return next(err);
  }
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

// Never fall back to a hard-coded secret: if SECRET is missing, use an ephemeral
// random secret so sessions cannot be forged (they will just expire on restart).
const effectiveSecret =
  sessionSecret || crypto.randomBytes(32).toString("hex");

const store = dbUrl
  ? MongoStore.create({
      mongoUrl: dbUrl,
      crypto: {
        secret: effectiveSecret,
      },
      touchAfter: 24 * 3600,
    })
  : undefined;

if (store) {
  store.on("error", (err) => {
    console.error("ERROR IN MONGO SESSION STORE", err);
  });
}

const sessionOptions = {
  ...(store ? { store } : {}),
  secret: effectiveSecret,
  resave: false,
  saveUninitialized: false,
  proxy: true,
  cookie: {
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
  },
};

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
app.use("/bookings", bookingRoutes);
app.use("/account", accountRoutes);
app.use("/wishlist", wishlistRoutes);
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
  const statusCode = err.statusCode || 500;
  const message =
    isProduction && statusCode >= 500
      ? "Something went wrong! Please try again later."
      : err.message || "Something went wrong!";
  res.status(statusCode).render("error.ejs", {
    message,
    currUser: res.locals.currUser || null,
    activeMode: res.locals.activeMode || "guest",
  });
});

// Start local HTTP server only outside Vercel serverless runtime
if (!process.env.VERCEL && require.main === module) {
  const port = process.env.PORT || 8080;
  app.listen(port, () => {
    console.log(`Server is listening on port ${port}`);
  });
}

module.exports = app;
