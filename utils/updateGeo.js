const mongoose = require("mongoose");
const Listing = require("../models/listing");
require("dotenv").config();

async function updateGeodata() {
    await mongoose.connect(process.env.ATLASDB_URL);

    const listings = await Listing.find({ $or: [
        { geometry: { $exists: false }},
        { "geometry.coordinates": { $size: 0 }}
    ]});

    console.log(`🔍 Found ${listings.length} listings missing coordinates...`);

    for (let listing of listings) {
        if (!listing.address) continue;

        const query = listing.address;
        const response = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=1&q=${encodeURIComponent(query)}`
        );
        const data = await response.json();

        if (data.length > 0) {
            listing.geometry = {
                type: "Point",
                coordinates: [Number(data[0].lon), Number(data[0].lat)]
            };
            await listing.save();
            console.log(`📌 Updated: ${listing.title}`);
        }
    }

    console.log("🎯 All done!");
    mongoose.connection.close();
}

updateGeodata();
