const mongoose = require("mongoose");
const Listing = require("../models/listing");

// City suggestions based on location/country
const citySuggestions = {
  "United States": {
    "Malibu": "Malibu",
    "New York City": "New York",
    "Aspen": "Aspen",
    "Portland": "Portland",
    "Miami": "Miami Beach",
    "Boston": "Boston",
    "Montana": "Bozeman",
    "New Hampshire": "Concord",
    "Aspen": "Aspen"
  },
  "Italy": {
    "Florence": "Florence",
    "Tuscany": "Florence"
  },
  "Greece": {
    "Greece": "Athens"
  },
  "Scotland": {
    "Scotland": "Edinburgh"
  },
  "Dubai": {
    "Dubai": "Dubai"
  },
  "Bali": {
    "Bali": "Denpasar"
  },
  "Phuket": {
    "Phuket": "Phuket"
  },
  "Maldives": {
    "Maldives": "Malé"
  },
  "Costa Rica": {
    "Costa Rica": "San José"
  },
  "Japan": {
    "Tokyo": "Tokyo"
  },
  "Charleston": {
    "Charleston": "Charleston"
  },
  "Serengeti": {
    "Serengeti": "Arusha"
  }
};

function getCityFromLocation(location, country) {
  // Try to extract city from location
  if (location && typeof location === 'string') {
    const loc = location.toLowerCase();
    
    // Check if location already looks like a city
    if (loc.includes('city') || loc.includes('beach') || loc.length < 20) {
      return location.split(',')[0].trim();
    }
    
    // Try country-specific mapping
    if (country && citySuggestions[country]) {
      const countryMap = citySuggestions[country];
      for (const [key, value] of Object.entries(countryMap)) {
        if (loc.includes(key.toLowerCase())) {
          return value;
        }
      }
    }
    
    // Default: use first part of location
    return location.split(',')[0].trim() || location.trim();
  }
  
  return null;
}

async function addCities() {
  try {
    await mongoose.connect("mongodb://127.0.0.1:27017/wanderlust");
    console.log("Connected to database\n");

    const listings = await Listing.find({});
    console.log(`Found ${listings.length} listings\n`);

    let updated = 0;
    for (const listing of listings) {
      // Skip if already has city
      if (listing.city && listing.city.trim() !== '') {
        console.log(`Skipping "${listing.title}" - already has city: ${listing.city}`);
        continue;
      }

      // Try to get city from location or country
      const city = getCityFromLocation(listing.location, listing.country);
      
      if (city) {
        listing.city = city;
        await listing.save();
        updated++;
        console.log(`Added city to "${listing.title}": ${city}`);
      } else {
        console.log(`Could not determine city for "${listing.title}" (Location: ${listing.location}, Country: ${listing.country})`);
      }
    }

    console.log(`\n✅ Complete! Updated ${updated} listings with city information.`);
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Error adding cities:", error);
    process.exit(1);
  }
}

addCities();


