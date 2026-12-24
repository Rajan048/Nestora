# 🌍 Nestora

A full-stack **Nestora** travel and stay booking web application, built with **Node.js**, **Express.js**, **MongoDB**, **EJS**, and **Firebase Authentication**.

---

## 🚀 Features

- 🔐 **Firebase Authentication + MongoDB Sessions**
  - Email & Password signup with mandatory email verification before MongoDB profile creation
  - Continue with Google (OAuth popup + backend Firebase Admin SDK ID token verification)
  - Forgot password, resend verification email, password visibility toggle, and secure session management (`express-session` + `connect-mongo`)
- 🧭 **Dual-Role Guest & Host Experience**
  - Single account for both booking stays and hosting properties
  - Dynamic **Account** dropdown in the navbar that adapts to **Guest Mode** and **Host Mode**
  - **My Profile**, **Account Settings**, **My Bookings**, **My Reviews**, **Host Dashboard**, **My Listings**, **My Reservations**, and **Earnings**
- 🏡 **Property Listings & Multi-Image Gallery**
  - Upload **1 to 4 property images** per listing (JPG, JPEG, PNG, WEBP) with live previews and parallel **Cloudinary** uploads
  - Airbnb-style responsive photo gallery with mobile swipe carousel and full-screen lightbox
  - Dynamic hosting duration calculated from the host's earliest listing date
- 📍 **Interactive Maps & Location Search**
  - **Leaflet + OpenStreetMap (Nominatim)** autocomplete address search, **Use My Current Location** browser geolocation, and draggable map markers
- 📅 **Booking System & Self-Booking Protection**
  - Logged-out visitors can preview the booking card, calculate prices (with 18% GST), and preserve selected dates/guests across Login & Signup
  - Prevents overlapping bookings and blocks owners from booking their own properties on both frontend and backend
  - Modern **My Bookings** dashboard with summary cards, status badges, and custom confirmation modals
- 🛟 **Support, Discover, Contact Us & Health Check**
  - Dedicated footer pages (`/help-center`, `/safety-information`, `/cancellation-options`, `/terms`, `/privacy`, `/about`, `/careers`, `/contact`, `/travel-blog`, `/forums`, `/invite-friends`, `/trending-stays`, `/beach-destinations`, `/mountains-ski`, `/start-hosting`, `/host-resources`, `/host-community`)
  - **Contact Us** saves enquiries to MongoDB and sends dual **EmailJS** notifications (owner notification + visitor auto-reply)
  - **Health Check API (`GET /api/health`)** for monitoring uptime and preventing Vercel cold starts with zero DB queries.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|-------------|----------|
| **Node.js & Express 5** | Backend runtime and web framework |
| **MongoDB & Mongoose** | Primary database and object modeling |
| **Firebase Auth & Admin SDK** | Client authentication and server-side ID token verification |
| **EJS & ejs-mate** | Server-side templating and layouts |
| **Bootstrap 5 & Lucide Icons** | Responsive UI styling and iconography |
| **Cloudinary & Multer** | Parallel image upload, optimization, and storage |
| **Leaflet & Nominatim** | Interactive maps, geocoding, and address autocomplete |
| **EmailJS** | Contact form owner notification & visitor auto-reply emails |

---

## 📂 Project Structure

```text
nestora/
│
├── config/          # Firebase Admin SDK initialization
├── controllers/     # Route handlers (listings, bookings, reviews, users, account, pages)
├── models/          # Mongoose schemas (User, Listing, Review, Booking, ContactMessage)
├── routes/          # Express routers
├── views/           # EJS templates (listings, bookings, account, users, pages, includes)
├── public/          # Static CSS, client JS modules, and vendored assets
├── utils/           # Helpers (ExpressError, wrapAsync, hostingDuration)
├── init/            # Initial sample data and local DB helpers
├── scripts/         # Utility and maintenance scripts
├── app.js           # Express application entry point
├── cloudConfig.js   # Cloudinary upload & cleanup helpers
├── authMiddleware.js # Auth, ownership, host, admin, and Joi validation middleware
├── schema.js        # Joi validation schemas
├── .env.example     # Environment variable template
└── README.md
```

---

## ⚙️ How to Run the Project

1. **Clone the repository**
   ```bash
   git clone https://github.com/Rajan048/wanderlust.git
   ```

2. **Open the project folder**
   ```bash
   cd nestora
   ```

3. **Install dependencies**
   ```bash
   npm install
   ```

4. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your credentials:
   ```env
   CLOUD_NAME=your_cloudinary_cloud_name
   CLOUD_API_KEY=your_cloudinary_api_key
   CLOUD_API_SECRET=your_cloudinary_api_secret

   ATLASDB_URL=mongodb+srv://your_username:your_password@your_cluster.mongodb.net/nestora
   SECRET=your_super_secret_session_key

   FIREBASE_API_KEY=your_firebase_web_api_key
   FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
   FIREBASE_PROJECT_ID=your_firebase_project_id
   FIREBASE_APP_ID=your_firebase_web_app_id
   FIREBASE_CLIENT_EMAIL=your_service_account_client_email
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nyour_private_key_here\n-----END PRIVATE KEY-----\n"

   EMAILJS_SERVICE_ID=your_emailjs_service_id
   OWNER_NOTIFICATION_TEMPLATE_ID=your_owner_notification_template_id
   AUTO_REPLY_TEMPLATE_ID=your_auto_reply_template_id
   EMAILJS_PUBLIC_KEY=your_emailjs_public_key
   CONTACT_RECIPIENT_EMAIL=your_support_recipient_email
   ```

5. **Start the server**
   ```bash
   node app.js
   ```

6. **Open in browser**
   ```text
   http://localhost:8080
   ```

---

## 📜 License

This project is licensed under the [MIT License](LICENSE).

---

## 👨‍💻 Author

**Rajan Saini**  
[LinkedIn](https://www.linkedin.com/in/rajansaini01/) | [GitHub](https://github.com/Rajan048)
