import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

const configMeta = document.querySelector('meta[name="firebase-config"]');
let firebaseConfig = {};
try {
  firebaseConfig = configMeta ? JSON.parse(configMeta.getAttribute("content") || "{}") : {};
} catch (_) {
  firebaseConfig = {};
}

function isConfigValid(cfg) {
  const required = ["apiKey", "authDomain", "projectId", "appId"];
  return required.every(
    (k) => cfg[k] && !String(cfg[k]).startsWith("your_") && String(cfg[k]).trim() !== ""
  );
}

let auth = null;
if (isConfigValid(firebaseConfig)) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
}

function showAuthAlert(container, message, type = "danger") {
  if (!container) return;
  container.className = `alert alert-${type}`;
  container.textContent = message;
  container.classList.remove("d-none");
}

function hideAuthAlert(container) {
  if (!container) return;
  container.classList.add("d-none");
  container.textContent = "";
}

function mapFirebaseError(err) {
  const code = err?.code || "";
  switch (code) {
    case "auth/email-already-in-use":
      return "An account with this email already exists. Please log in instead.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "Password should be at least 6 characters.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/popup-closed-by-user":
      return "Google sign-in popup was closed before completing.";
    case "auth/unauthorized-domain":
      return "This domain is not authorized in Firebase Console (add localhost to Authorized domains).";
    default:
      return err?.message || "Authentication failed. Please try again.";
  }
}

async function exchangeTokenWithBackend(idToken, displayName) {
  const res = await fetch("/auth/firebase", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ idToken, displayName }),
  });

  const data = await res.json();
  if (!res.ok || !data.ok) {
    const error = new Error(data.message || "Backend authentication failed.");
    error.code = data.code || "BACKEND_ERROR";
    throw error;
  }
  return data;
}

function ensureAuthReady(alertBox) {
  if (!auth) {
    showAuthAlert(
      alertBox,
      "Firebase is not configured yet. Please add your Firebase Web SDK keys to .env."
    );
    return false;
  }
  return true;
}

// --- Signup Page ---
const signupForm = document.getElementById("firebase-signup-form");
if (signupForm) {
  const alertBox = document.getElementById("auth-alert");
  const verificationBox = document.getElementById("verification-box");
  const resendBtn = document.getElementById("resend-verification-btn");
  const checkVerifiedBtn = document.getElementById("check-verified-btn");
  const submitBtn = document.getElementById("signup-submit-btn");
  let pendingUser = null;

  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideAuthAlert(alertBox);

    if (!signupForm.checkValidity()) {
      signupForm.classList.add("was-validated");
      return;
    }
    if (!ensureAuthReady(alertBox)) return;

    const name = document.getElementById("username").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    submitBtn.disabled = true;
    submitBtn.textContent = "Creating account...";

    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      await sendEmailVerification(cred.user);
      pendingUser = cred.user;

      signupForm.classList.add("d-none");
      if (verificationBox) {
        verificationBox.classList.remove("d-none");
      }
      showAuthAlert(
        alertBox,
        `Verification email sent to ${email}. Please verify your email before logging in.`,
        "info"
      );
    } catch (err) {
      showAuthAlert(alertBox, mapFirebaseError(err));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "SignUp";
    }
  });

  if (resendBtn) {
    resendBtn.addEventListener("click", async () => {
      if (!pendingUser) return;
      resendBtn.disabled = true;
      try {
        await sendEmailVerification(pendingUser);
        showAuthAlert(alertBox, "Verification email resent. Check your inbox.", "success");
      } catch (err) {
        showAuthAlert(alertBox, mapFirebaseError(err));
      } finally {
        resendBtn.disabled = false;
      }
    });
  }

  if (checkVerifiedBtn) {
    checkVerifiedBtn.addEventListener("click", async () => {
      if (!pendingUser) return;
      checkVerifiedBtn.disabled = true;
      try {
        await pendingUser.reload();
        if (!pendingUser.emailVerified) {
          showAuthAlert(
            alertBox,
            "Email is not verified yet. Please click the link in your inbox first.",
            "warning"
          );
          return;
        }
        const idToken = await pendingUser.getIdToken(true);
        const data = await exchangeTokenWithBackend(idToken, pendingUser.displayName);
        window.location.href = data.redirectUrl || "/listings";
      } catch (err) {
        showAuthAlert(alertBox, mapFirebaseError(err));
      } finally {
        checkVerifiedBtn.disabled = false;
      }
    });
  }
}

// --- Login Page ---
const loginForm = document.getElementById("firebase-login-form");
if (loginForm) {
  const alertBox = document.getElementById("auth-alert");
  const resendWrapper = document.getElementById("login-resend-wrapper");
  const resendBtn = document.getElementById("login-resend-btn");
  const submitBtn = document.getElementById("login-submit-btn");
  let unverifiedUser = null;

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideAuthAlert(alertBox);
    if (resendWrapper) resendWrapper.classList.add("d-none");

    if (!loginForm.checkValidity()) {
      loginForm.classList.add("was-validated");
      return;
    }
    if (!ensureAuthReady(alertBox)) return;

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    submitBtn.disabled = true;
    submitBtn.textContent = "Logging in...";

    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await cred.user.reload();

      if (!cred.user.emailVerified) {
        unverifiedUser = cred.user;
        showAuthAlert(
          alertBox,
          "Your email is not verified yet. Please verify your email before accessing Nestora.",
          "warning"
        );
        if (resendWrapper) resendWrapper.classList.remove("d-none");
        return;
      }

      const idToken = await cred.user.getIdToken(true);
      const data = await exchangeTokenWithBackend(idToken, cred.user.displayName);
      window.location.href = data.redirectUrl || "/listings";
    } catch (err) {
      showAuthAlert(alertBox, mapFirebaseError(err));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Login";
    }
  });

  if (resendBtn) {
    resendBtn.addEventListener("click", async () => {
      if (!unverifiedUser) return;
      resendBtn.disabled = true;
      try {
        await sendEmailVerification(unverifiedUser);
        await signOut(auth);
        unverifiedUser = null;
        if (resendWrapper) resendWrapper.classList.add("d-none");
        showAuthAlert(
          alertBox,
          "Verification email resent! Please check your inbox and then log in.",
          "success"
        );
      } catch (err) {
        showAuthAlert(alertBox, mapFirebaseError(err));
      } finally {
        resendBtn.disabled = false;
      }
    });
  }

  // Forgot Password flow
  const forgotToggle = document.getElementById("forgot-password-toggle");
  const forgotPanel = document.getElementById("forgot-password-panel");
  const forgotSendBtn = document.getElementById("forgot-password-send");

  if (forgotToggle && forgotPanel) {
    forgotToggle.addEventListener("click", (e) => {
      e.preventDefault();
      forgotPanel.classList.toggle("d-none");
    });
  }

  if (forgotSendBtn) {
    forgotSendBtn.addEventListener("click", async () => {
      hideAuthAlert(alertBox);
      if (!ensureAuthReady(alertBox)) return;

      const resetEmailInput = document.getElementById("reset-email");
      const resetEmail = (resetEmailInput?.value || document.getElementById("email")?.value || "").trim();
      if (!resetEmail) {
        showAuthAlert(alertBox, "Please enter your email address to reset your password.");
        return;
      }

      forgotSendBtn.disabled = true;
      try {
        await sendPasswordResetEmail(auth, resetEmail);
        showAuthAlert(
          alertBox,
          `Password reset link sent to ${resetEmail}. Please check your inbox.`,
          "success"
        );
        if (forgotPanel) forgotPanel.classList.add("d-none");
      } catch (err) {
        showAuthAlert(alertBox, mapFirebaseError(err));
      } finally {
        forgotSendBtn.disabled = false;
      }
    });
  }
}

// --- Continue with Google (Signup & Login) ---
const googleBtn = document.getElementById("google-auth-btn");
if (googleBtn) {
  const alertBox = document.getElementById("auth-alert");
  googleBtn.addEventListener("click", async () => {
    hideAuthAlert(alertBox);
    if (!ensureAuthReady(alertBox)) return;

    googleBtn.disabled = true;
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken(true);
      const data = await exchangeTokenWithBackend(idToken, result.user.displayName);
      window.location.href = data.redirectUrl || "/listings";
    } catch (err) {
      showAuthAlert(alertBox, mapFirebaseError(err));
    } finally {
      googleBtn.disabled = false;
    }
  });
}

// --- Logout (Navbar) ---
document.querySelectorAll("[data-logout-btn]").forEach((logoutLink) => {
  logoutLink.addEventListener("click", async (e) => {
    e.preventDefault();
    try {
      if (auth) {
        await signOut(auth);
      }
    } catch (_) {
      // Ignore client signOut errors and still clear server session
    }
    window.location.href = "/logout";
  });
});
