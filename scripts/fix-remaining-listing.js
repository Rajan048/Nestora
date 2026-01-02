const mongoose = require("mongoose");
const Listing = require("../models/listing");
require("dotenv").config();

async function fixRemaining() {
  try {
    await mongoose.connect(process.env.ATLASDB_URL);
    console.log("🌍 Connected to MongoDB\n");

    // Find listings with default coordinates or missing addresses
    const listings = await Listing.find({
      $or: [
        { 
          "geometry.coordinates": [77.1025, 28.7041] 
        },
        { 
          address: { $exists: false } 
        },
        { 
          address: "" 
        }
      ]
    });

    console.log(`📋 Found ${listings.length} listings to fix\n`);

    const simpleAddresses = [
      "Mumbai, Maharashtra, India",
      "Delhi, India",
      "Bangalore, Karnataka, India",
      "Hyderabad, Telangana, India",
      "Chennai, Tamil Nadu, India",
      "Kolkata, West Bengal, India",
      "Pune, Maharashtra, India",
      "Jaipur, Rajasthan, India",
      "Ahmedabad, Gujarat, India",
      "Surat, Gujarat, India",
      "Lucknow, Uttar Pradesh, India",
      "Kanpur, Uttar Pradesh, India",
      "Nagpur, Maharashtra, India",
      "Indore, Madhya Pradesh, India",
      "Thane, Maharashtra, India",
      "Bhopal, Madhya Pradesh, India",
      "Visakhapatnam, Andhra Pradesh, India",
      "Patna, Bihar, India",
      "Vadodara, Gujarat, India",
      "Ghaziabad, Uttar Pradesh, India"
    ];

    let updated = 0;

    for (let listing of listings) {
      const randomAddress = simpleAddresses[Math.floor(Math.random() * simpleAddresses.length)];
      
      try {
        const geoResponse = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&accept-language=en&q=${encodeURIComponent(randomAddress)}`,
          {
            headers: {
              'User-Agent': 'Wanderlust-App/1.0 (admin@wanderlust.com)'
            }
          }
        );
        const geoData = await geoResponse.json();

        if (geoData.length > 0) {
          listing.address = geoData[0].display_name;
          listing.geometry = {
            type: "Point",
            coordinates: [Number(geoData[0].lon), Number(geoData[0].lat)]
          };
          await listing.save();
          console.log(`✅ Updated: "${listing.title}" with address: ${geoData[0].display_name}`);
          updated++;
        }

        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`❌ Error updating "${listing.title}":`, error.message);
      }
    }

    console.log(`\n✨ Updated ${updated} listings!`);

  } catch (err) {
    console.error("❌ Error:", err);
  } finally {
    mongoose.connection.close();
  }
}

fixRemaining();

