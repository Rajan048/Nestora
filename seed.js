require("dotenv").config();
const mongoose = require("mongoose");
const Listing = require("./models/listing");
const User = require("./models/user");
const { data: sampleListings } = require("./init/data");

const dbUrl = process.env.ATLASDB_URL;

async function geocodeAddress(location, country) {
  try {
    // Create a search query from location and country
    const query = `${location}, ${country}`;
    const geoResponse = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&accept-language=en&q=${encodeURIComponent(query)}`,
      {
        headers: {
          'User-Agent': 'Wanderlust-App/1.0 (admin@wanderlust.com)'
        }
      }
    );
    const geoData = await geoResponse.json();

    if (geoData.length > 0) {
      return {
        address: geoData[0].display_name,
        geometry: {
          type: "Point",
          coordinates: [Number(geoData[0].lon), Number(geoData[0].lat)]
        }
      };
    }
  } catch (error) {
    console.error(`Error geocoding ${location}, ${country}:`, error.message);
  }
  
  // Return default if geocoding fails
  return {
    address: `${location}, ${country}`,
    geometry: {
      type: "Point",
      coordinates: [77.1025, 28.7041] // Default: Delhi
    }
  };
}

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

    console.log("📍 Geocoding addresses for listings...");
    const updatedListings = [];

    for (let listing of sampleListings) {
      const geoData = await geocodeAddress(listing.location, listing.country);
      
      updatedListings.push({
        ...listing,
        owner: admin._id,
        address: geoData.address,
        geometry: geoData.geometry
      });

      // Add delay to respect Nominatim rate limits
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    await Listing.insertMany(updatedListings);
    console.log(`🌱 Seeded ${updatedListings.length} listings successfully with addresses and coordinates!`);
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
