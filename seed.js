require("dotenv").config();
const mongoose = require("mongoose");
const Listing = require("./models/listing");
const User = require("./models/user");
const { data: sampleListings } = require("./init/data");

const dbUrl = process.env.ATLASDB_URL;

async function seedDB() {
  try {
    await mongoose.connect(dbUrl);
    console.log("🌍 Connected to MongoDB TEST database");

    console.log("🗑 Removing old listings...");
    await Listing.deleteMany({});

    const admin = await User.findOne({ username: "wanderlust_admin" });

    if (!admin) {
      console.log("❌ Admin not found! Run createAdmin.js first.");
      return;
    }

    const updatedListings = sampleListings.map((listing) => ({
      ...listing,
      owner: admin._id,
    }));

    await Listing.insertMany(updatedListings);
    console.log("🌱 Seeded successfully into TEST database!");
  } catch (err) {
    console.error("❌ Error during seeding:", err);
  } finally {
    mongoose.connection.close();
  }
}

seedDB();





























// // ===============for Local Host================


// const mongoose = require("mongoose");
// const Listing = require("./models/listing");
// const User = require("./models/user");
// const { data: sampleListings } = require("./init/data");

// mongoose
//   .connect("mongodb://127.0.0.1:27017/wanderlust")
//   .then(() => console.log("📌 Connected to DB"))
//   .catch((err) => console.log(err));

// const seedDB = async () => {
//   try {
//     console.log("🗑 Removing old listings...");
//     await Listing.deleteMany({});

//     const admin = await User.findOne({ username: "wanderlust_admin" });

//     if (!admin) {
//       console.log("❌ Admin not found! Please run createAdmin.js first.");
//       return;
//     }

//     const updatedListings = sampleListings.map((listing) => ({
//       ...listing,
//       owner: admin._id,
//     }));

//     await Listing.insertMany(updatedListings);

//     console.log("🌱 Seeded successfully with admin as owner!");
//   } catch (err) {
//     console.error("❌ Error during seeding:", err);
//   } finally {
//     mongoose.connection.close();
//   }
// };

// seedDB();
