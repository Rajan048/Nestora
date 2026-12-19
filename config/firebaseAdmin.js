const { initializeApp, getApps, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const fs = require("fs");
const path = require("path");

let cachedApp = null;

function hasRealValue(val) {
  return Boolean(val && !val.startsWith("your_") && val.trim() !== "");
}

function initFirebaseAdmin() {
  if (cachedApp) {
    return cachedApp;
  }

  const existingApps = getApps();
  if (existingApps.length > 0) {
    cachedApp = existingApps[0];
    return cachedApp;
  }

  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  try {
    if (hasRealValue(serviceAccountPath)) {
      const resolvedPath = path.resolve(process.cwd(), serviceAccountPath);
      if (fs.existsSync(resolvedPath)) {
        const serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
        cachedApp = initializeApp({
          credential: cert(serviceAccount),
        });
        return cachedApp;
      }
    }

    if (
      hasRealValue(projectId) &&
      hasRealValue(clientEmail) &&
      hasRealValue(privateKey)
    ) {
      cachedApp = initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey: privateKey.replace(/\\n/g, "\n"),
        }),
      });
      return cachedApp;
    }
  } catch (err) {
    console.error("Firebase Admin initialization error:", err.message);
  }

  return null;
}

function isFirebaseAdminConfigured() {
  return Boolean(initFirebaseAdmin());
}

async function verifyFirebaseIdToken(idToken) {
  const app = initFirebaseAdmin();
  if (!app) {
    const err = new Error(
      "Firebase Admin SDK is not configured. Please set Firebase credentials in .env."
    );
    err.statusCode = 503;
    throw err;
  }
  return getAuth(app).verifyIdToken(idToken);
}

module.exports = {
  initFirebaseAdmin,
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken,
};
