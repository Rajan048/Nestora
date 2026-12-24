const User = require("../models/user");
const { verifyFirebaseIdToken } = require("../config/firebaseAdmin");

async function generateUniqueUsername(baseName, uid) {
    const cleaned = (baseName || "user")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 40) || "user";

    const existing = await User.findOne({ username: cleaned });
    if (!existing) {
        return cleaned;
    }

    const suffix = uid ? uid.slice(0, 5) : Math.random().toString(36).slice(2, 7);
    let candidate = `${cleaned}_${suffix}`;
    let counter = 1;
    while (await User.findOne({ username: candidate })) {
        candidate = `${cleaned}_${suffix}${counter}`;
        counter += 1;
    }
    return candidate;
}

function buildSafeRedirectUrl(query) {
    const rawRedirect = typeof query.redirect === "string" ? query.redirect.trim() : "";
    if (
        !rawRedirect ||
        !rawRedirect.startsWith("/") ||
        rawRedirect.startsWith("//") ||
        /[\\\r\n]/.test(rawRedirect)
    ) {
        return null;
    }
    const [basePath, existingQuery] = rawRedirect.split("?");
    const params = new URLSearchParams(existingQuery || "");
    if (query.checkIn && !params.has("checkIn")) params.set("checkIn", String(query.checkIn));
    if (query.checkOut && !params.has("checkOut")) params.set("checkOut", String(query.checkOut));
    if (query.guests && !params.has("guests")) params.set("guests", String(query.guests));
    const qs = params.toString();
    return `${basePath}${qs ? `?${qs}` : ""}`;
}

module.exports.renderSignupForm = (req, res) => {
    const safeRedirect = buildSafeRedirectUrl(req.query);
    if (safeRedirect) {
        req.session.redirectUrl = safeRedirect;
    }
    const authRedirect = safeRedirect || req.session.redirectUrl || "";
    const authSwitchQuery = authRedirect
        ? `?redirect=${encodeURIComponent(authRedirect)}`
        : "";
    res.render("./users/signup.ejs", { authSwitchQuery });
};

module.exports.renderLoginForm = (req, res) => {
    const safeRedirect = buildSafeRedirectUrl(req.query);
    if (safeRedirect) {
        req.session.redirectUrl = safeRedirect;
    }
    const authRedirect = safeRedirect || req.session.redirectUrl || "";
    const authSwitchQuery = authRedirect
        ? `?redirect=${encodeURIComponent(authRedirect)}`
        : "";
    res.render("./users/login.ejs", { authSwitchQuery });
};

module.exports.firebaseAuth = async (req, res, next) => {
    try {
        const { idToken, displayName } = req.body || {};
        if (!idToken || typeof idToken !== "string") {
            return res.status(400).json({
                ok: false,
                message: "Missing Firebase ID token.",
            });
        }

        const decoded = await verifyFirebaseIdToken(idToken);
        const uid = decoded.uid;
        const email = decoded.email ? decoded.email.toLowerCase().trim() : null;
        const signInProvider = decoded.firebase?.sign_in_provider || "password";
        const authProvider = signInProvider === "google.com" ? "google" : "password";

        if (!email) {
            return res.status(400).json({
                ok: false,
                message: "An email address is required to authenticate.",
            });
        }

        // Prevent unverified email/password users from creating a MongoDB profile or accessing the site
        if (!decoded.email_verified) {
            return res.status(403).json({
                ok: false,
                code: "EMAIL_NOT_VERIFIED",
                message: "Please verify your email address before accessing Nestora.",
            });
        }

        let user = await User.findOne({ firebaseUid: uid });
        let isNewUser = false;

        if (!user) {
            // Never silently attach a new Firebase UID to an existing account by
            // email alone: that would allow taking over a local account.
            const existingByEmail = await User.findOne({ email });
            if (existingByEmail) {
                return res.status(409).json({
                    ok: false,
                    code: "ACCOUNT_EXISTS",
                    message: "An account with this email already exists. Sign in with your original method to link Firebase access.",
                });
            }

            const preferredName = displayName || decoded.name || email.split("@")[0];
            const username = await generateUniqueUsername(preferredName, uid);
            user = new User({
                username,
                email,
                firebaseUid: uid,
                authProvider,
                emailVerified: true,
                avatar: decoded.picture || "",
            });
            await user.save();
            isNewUser = true;
        } else if (!user.emailVerified) {
            user.emailVerified = true;
            await user.save();
        }

        const redirectUrl = req.session.redirectUrl || "/listings";

        // Regenerate session to prevent session fixation
        req.session.regenerate((regenErr) => {
            if (regenErr) {
                return next(regenErr);
            }
            req.login(user, (loginErr) => {
                if (loginErr) {
                    return next(loginErr);
                }
                req.flash(
                    "success",
                    isNewUser ? "Welcome to Nestora!" : "Welcome back to Nestora!"
                );
                return res.json({
                    ok: true,
                    redirectUrl,
                });
            });
        });
    } catch (err) {
        const statusCode = err.statusCode || 401;
        return res.status(statusCode).json({
            ok: false,
            message: err.message || "Authentication failed.",
        });
    }
};

module.exports.logout = (req, res, next) => {
    const wantsJson = req.xhr || req.headers.accept?.includes("application/json");
    req.logout((err) => {
        if (err) {
            return next(err);
        }
        req.session.destroy((destroyErr) => {
            if (destroyErr) {
                return next(destroyErr);
            }
            res.clearCookie("connect.sid");
            if (wantsJson) {
                return res.json({ ok: true, redirectUrl: "/listings" });
            }
            return res.redirect("/listings");
        });
    });
};
