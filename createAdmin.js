require("dotenv").config();
const mongoose = require("mongoose");
const User = require("./models/user");

const dbUrl = process.env.ATLASDB_URL;

async function createAdmin() {
  try {
    await mongoose.connect(dbUrl);
    console.log("🌍 Connected to MongoDB TEST database");

    let admin = await User.findOne({ username: "wanderlust_admin" });

    if (admin) {
      // Update existing admin to have isAdmin flag
      admin.isAdmin = true;
      await admin.save();
      console.log("✅ Admin updated with isAdmin flag:", admin.username);
    } else {
      admin = new User({
        username: "wanderlust_admin",
        email: "admin@wanderlust.com",
        isAdmin: true
      });

      await User.register(admin, "admin123");
      console.log("🎉 Admin created successfully:", admin.username);
    }
  } catch (err) {
    console.log("❌ Error creating admin:", err);
  } finally {
    mongoose.connection.close();
  }
}

createAdmin();



























// require("dotenv").config();
// const mongoose = require("mongoose");
// const User = require("./models/user"); // Make sure path is correct

// const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017/wanderlust";

// mongoose.connect(MONGO_URL)
//   .then(() => console.log("✅ Connected to MongoDB"))
//   .catch((err) => console.log("❌ DB Connection Error:", err));

// const createAdmin = async () => {
//   try {
//     // Check if admin already exists
//     let admin = await User.findOne({ username: "wanderlust_admin" });

//     if (admin) {
//       console.log("⚠️ Admin already exists:", admin);
//     } else {
//       // Create admin with password hashing via passport-local-mongoose
//       admin = new User({ 
//         username: "wanderlust_admin", 
//         email: "admin@wanderlust.com" 
//       });

//       await User.register(admin, "admin123"); // password will be hashed

//       console.log("🎉 Admin created successfully:", admin);
//     }
//   } catch (err) {
//     console.log("❌ Error creating admin:", err);
//   } finally {
//     mongoose.connection.close();
//   }
// };

// createAdmin();
