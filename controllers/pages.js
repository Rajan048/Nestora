const Listing = require("../models/listing");
const ContactMessage = require("../models/contactMessage");

const ALLOWED_CATEGORIES = new Set([
  "Booking & Reservations",
  "Cancellation & Refunds",
  "Account & Login",
  "Hosting & Listings",
  "Safety & Trust",
  "Careers",
  "General Inquiry",
]);

function renderPage(res, template, options = {}) {
  res.render(template, {
    pageTitle: options.pageTitle || "Nestora",
    ...options,
  });
}

// --- Support ---
module.exports.helpCenter = (req, res) => {
  renderPage(res, "pages/help-center.ejs", {
    pageTitle: "Help Center | Nestora",
  });
};

module.exports.safetyInfo = (req, res) => {
  renderPage(res, "pages/safety.ejs", {
    pageTitle: "Safety Information | Nestora",
  });
};

module.exports.cancellationOptions = (req, res) => {
  renderPage(res, "pages/cancellation.ejs", {
    pageTitle: "Cancellation Options | Nestora",
  });
};

module.exports.terms = (req, res) => {
  renderPage(res, "pages/terms.ejs", {
    pageTitle: "Terms of Service | Nestora",
  });
};

module.exports.privacy = (req, res) => {
  renderPage(res, "pages/privacy.ejs", {
    pageTitle: "Privacy Policy | Nestora",
  });
};

// --- Company ---
module.exports.about = (req, res) => {
  renderPage(res, "pages/about.ejs", {
    pageTitle: "About Nestora | Nestora",
  });
};

module.exports.careers = (req, res) => {
  renderPage(res, "pages/careers.ejs", {
    pageTitle: "Careers | Nestora",
  });
};

module.exports.contactForm = (req, res) => {
  const preselectedCategory =
    typeof req.query.category === "string" && ALLOWED_CATEGORIES.has(req.query.category)
      ? req.query.category
      : "General Inquiry";
  const emailjsConfig = {
    serviceId: process.env.EMAILJS_SERVICE_ID || "",
    ownerTemplateId: process.env.OWNER_NOTIFICATION_TEMPLATE_ID || "",
    autoReplyTemplateId:
      process.env.AUTO_REPLY_TEMPLATE_ID || process.env.EMAILJS_TEMPLATE_ID || "",
    publicKey: process.env.EMAILJS_PUBLIC_KEY || "",
    ownerEmail: process.env.CONTACT_RECIPIENT_EMAIL || "rajrishabh0111@gmail.com",
  };
  renderPage(res, "pages/contact.ejs", {
    pageTitle: "Contact Us | Nestora",
    preselectedCategory,
    emailjsConfig,
  });
};

module.exports.submitContact = async (req, res) => {
  const wantsJson =
    req.xhr ||
    req.headers.accept?.includes("application/json") ||
    req.is("application/json");

  const fail = (status, message) => {
    if (wantsJson) return res.status(status).json({ ok: false, message });
    req.flash("error", message);
    return res.redirect("/contact");
  };

  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const subject = typeof req.body.subject === "string" ? req.body.subject.trim() : "";
    const category =
      typeof req.body.category === "string" && ALLOWED_CATEGORIES.has(req.body.category)
        ? req.body.category
        : "General Inquiry";
    const message = typeof req.body.message === "string" ? req.body.message.trim() : "";

    if (!name || name.length < 2) {
      return fail(400, "Please enter your name (at least 2 characters).");
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      return fail(400, "Please enter a valid email address.");
    }
    if (!subject || subject.length < 3) {
      return fail(400, "Please enter a brief subject for your message.");
    }
    if (!message || message.length < 10) {
      return fail(400, "Please enter a message (at least 10 characters).");
    }

    const saved = await ContactMessage.create({
      name: name.slice(0, 120),
      email: email.slice(0, 180),
      subject: subject.slice(0, 160),
      category,
      message: message.slice(0, 2000),
      user: req.user ? req.user._id : null,
    });

    if (wantsJson) {
      return res.status(201).json({
        ok: true,
        referenceId: saved._id.toString().slice(-8).toUpperCase(),
        message: "Thank you for contacting Nestora! Your message has been received.",
      });
    }

    req.flash("success", "Thank you for contacting Nestora! Your message has been received.");
    return res.redirect("/contact");
  } catch (err) {
    console.error("Contact form error:", err);
    return fail(500, "We could not send your message right now. Please try again shortly.");
  }
};

// --- Hosting ---
module.exports.startHosting = (req, res) => {
  renderPage(res, "pages/start-hosting.ejs", {
    pageTitle: "Start Hosting | Nestora",
  });
};

module.exports.hostResources = (req, res) => {
  renderPage(res, "pages/host-resources.ejs", {
    pageTitle: "Host Resources | Nestora",
  });
};

module.exports.hostCommunity = (req, res) => {
  renderPage(res, "pages/host-community.ejs", {
    pageTitle: "Host Community | Nestora",
  });
};

// --- Community ---
module.exports.blog = (req, res) => {
  renderPage(res, "pages/blog.ejs", {
    pageTitle: "Travel Blog | Nestora",
  });
};

module.exports.forums = (req, res) => {
  renderPage(res, "pages/forums.ejs", {
    pageTitle: "Community Forums | Nestora",
  });
};

module.exports.inviteFriends = (req, res) => {
  renderPage(res, "pages/invite.ejs", {
    pageTitle: "Invite Friends | Nestora",
  });
};

// --- Discover (real database listings) ---
module.exports.discoverTrending = async (req, res) => {
  const listings = await Listing.find({ category: "trending" }).limit(24);
  const fallback = listings.length > 0 ? listings : await Listing.find({}).sort({ createdAt: -1 }).limit(12);
  renderPage(res, "pages/discover.ejs", {
    pageTitle: "Trending Stays | Nestora",
    eyebrow: "Discover",
    heading: "Trending Stays",
    subtitle: "Explore popular properties currently listed on Nestora.",
    icon: "flame",
    listings: fallback,
    isFiltered: listings.length > 0,
  });
};

module.exports.discoverBeach = async (req, res) => {
  const listings = await Listing.find({
    $or: [
      { category: "beach" },
      { address: { $regex: "beach|coast|goa|ocean|sea", $options: "i" } },
      { location: { $regex: "beach|coast|goa|ocean|sea", $options: "i" } },
      { title: { $regex: "beach|coast|villa|sea|ocean", $options: "i" } },
    ],
  }).limit(24);
  renderPage(res, "pages/discover.ejs", {
    pageTitle: "Beach Destinations | Nestora",
    eyebrow: "Discover",
    heading: "Beach Destinations",
    subtitle: "Coastal escapes and beachside stays based on real Nestora listings.",
    icon: "umbrella",
    listings,
    isFiltered: true,
  });
};

module.exports.discoverMountains = async (req, res) => {
  const listings = await Listing.find({
    $or: [
      { category: { $in: ["mountains", "cabins", "arctic"] } },
      { address: { $regex: "mountain|hill|manali|shimla|ski|snow|alps|cabin", $options: "i" } },
      { location: { $regex: "mountain|hill|manali|shimla|ski|snow|alps|cabin", $options: "i" } },
      { title: { $regex: "mountain|hill|cabin|chalet|ski|peak", $options: "i" } },
    ],
  }).limit(24);
  renderPage(res, "pages/discover.ejs", {
    pageTitle: "Mountains & Ski | Nestora",
    eyebrow: "Discover",
    heading: "Mountains & Ski",
    subtitle: "Highland retreats, cozy cabins, and mountain getaways from our hosts.",
    icon: "mountain-snow",
    listings,
    isFiltered: true,
  });
};
