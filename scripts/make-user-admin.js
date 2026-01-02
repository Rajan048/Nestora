const mongoose = require("mongoose");
const User = require("../models/user");
require("dotenv").config();

async function makeUserAdmin() {
  try {
    await mongoose.connect(process.env.ATLASDB_URL);
    console.log("🌍 Connected to MongoDB\n");

    // Get username from command line argument
    const username = process.argv[2];

    if (!username) {
      console.log("❌ Please provide a username!");
      console.log("Usage: node scripts/make-user-admin.js <username>");
      process.exit(1);
    }

    const user = await User.findOne({ username: username });

    if (!user) {
      console.log(`❌ User "${username}" not found!`);
      process.exit(1);
    }

    if (user.isAdmin) {
      console.log(`ℹ️  User "${username}" is already an admin.`);
    } else {
      user.isAdmin = true;
      await user.save();
      console.log(`✅ User "${username}" is now an admin!`);
      console.log(`   They can now access the Admin Panel.`);
    }

  } catch (err) {
    console.error("❌ Error:", err);
  } finally {
    mongoose.connection.close();
  }
}

makeUserAdmin();

