const mongoose = require("mongoose");
const Listing = require("../models/listing");
require("dotenv").config();

// List of valid addresses from different locations (all in English)
const validAddresses = [
  "Taj Mahal, Dharmapuri, Agra, Uttar Pradesh, 282001, India",
  "Gateway of India, Apollo Bandar, Colaba, Mumbai, Maharashtra, 400001, India",
  "India Gate, Rajpath, New Delhi, Delhi, 110001, India",
  "Red Fort, Netaji Subhash Marg, Lal Qila, Old Delhi, Delhi, 110006, India",
  "Hawa Mahal, Hawa Mahal Rd, Badi Choupad, Jaipur, Rajasthan, 302002, India",
  "Golden Temple, Golden Temple Rd, Atta Mandi, Katra Ahluwalia, Amritsar, Punjab, 143006, India",
  "Marina Beach, Marina Beach Road, Chennai, Tamil Nadu, 600005, India",
  "Victoria Memorial, 1, Queens Way, Kolkata, West Bengal, 700071, India",
  "Charminar, Charminar Rd, Char Kaman, Ghansi Bazaar, Hyderabad, Telangana, 500002, India",
  "Meenakshi Temple, Madurai Main, Madurai, Tamil Nadu, 625001, India",
  "Qutub Minar, Mehrauli, New Delhi, Delhi, 110030, India",
  "Lotus Temple, Bahapur, Shambhu Dayal Bagh, Kalkaji, New Delhi, Delhi, 110019, India",
  "Akshardham Temple, Noida Mor, Pandav Nagar, New Delhi, Delhi, 110092, India",
  "Jama Masjid, Jama Masjid Rd, Jama Masjid, Old Delhi, Delhi, 110006, India",
  "Humayun's Tomb, Mathura Rd, Nizamuddin, New Delhi, Delhi, 110013, India",
  "Ellora Caves, Ellora, Maharashtra, 431102, India",
  "Ajanta Caves, Ajanta, Maharashtra, 431117, India",
  "Konark Sun Temple, Konark, Odisha, 752111, India",
  "Khajuraho Group of Monuments, Khajuraho, Madhya Pradesh, 471606, India",
  "Mysore Palace, Sayyaji Rao Rd, Agrahara, Chamrajpura, Mysuru, Karnataka, 570001, India",
  "Hampi, Hampi, Karnataka, 583239, India",
  "Varanasi Ghats, Varanasi, Uttar Pradesh, 221001, India",
  "Rishikesh, Rishikesh, Uttarakhand, 249201, India",
  "Shimla, Shimla, Himachal Pradesh, 171001, India",
  "Manali, Manali, Himachal Pradesh, 175131, India",
  "Goa Beach, Calangute, Goa, 403516, India",
  "Kerala Backwaters, Alleppey, Kerala, 688001, India",
  "Darjeeling, Darjeeling, West Bengal, 734101, India",
  "Ooty, Ooty, Tamil Nadu, 643001, India",
  "Munnar, Munnar, Kerala, 685612, India",
  "Leh, Leh, Ladakh, 194101, India",
  "Jaisalmer Fort, Jaisalmer, Rajasthan, 345001, India",
  "Udaipur City Palace, Udaipur, Rajasthan, 313001, India",
  "Jodhpur Mehrangarh Fort, Jodhpur, Rajasthan, 342001, India",
  "Pushkar, Pushkar, Rajasthan, 305022, India",
  "Ranthambore National Park, Sawai Madhopur, Rajasthan, 322001, India",
  "Kochi, Kochi, Kerala, 682001, India",
  "Pondicherry, Puducherry, 605001, India",
  "Auroville, Auroville, Tamil Nadu, 605101, India",
  "Mahabalipuram, Mahabalipuram, Tamil Nadu, 603104, India",
  "Coorg, Madikeri, Karnataka, 571201, India",
  "Wayanad, Wayanad, Kerala, 673121, India",
  "Kodaikanal, Kodaikanal, Tamil Nadu, 624101, India",
  "Mahabaleshwar, Mahabaleshwar, Maharashtra, 412806, India",
  "Lonavala, Lonavala, Maharashtra, 410401, India",
  "Nainital, Nainital, Uttarakhand, 263001, India",
  "Mussoorie, Mussoorie, Uttarakhand, 248179, India",
  "Gangtok, Gangtok, Sikkim, 737101, India",
  "Kolkata Howrah Bridge, Kolkata, West Bengal, 700001, India",
  "Bangalore Lalbagh, Bangalore, Karnataka, 560004, India",
  "Hyderabad Hussain Sagar, Hyderabad, Telangana, 500004, India"
];

async function addRandomAddresses() {
  try {
    await mongoose.connect(process.env.ATLASDB_URL);
    console.log("🌍 Connected to MongoDB");

    // Find all listings that need addresses
    const listings = await Listing.find({});
    console.log(`📋 Found ${listings.length} listings to update...`);

    let updated = 0;
    let skipped = 0;

    for (let listing of listings) {
      // Check if listing has default coordinates (Delhi) - these need to be updated
      const hasDefaultCoords = listing.geometry && 
                               listing.geometry.coordinates && 
                               listing.geometry.coordinates.length === 2 &&
                               listing.geometry.coordinates[0] === 77.1025 && 
                               listing.geometry.coordinates[1] === 28.7041;
      
      // Skip only if listing has a valid address AND non-default coordinates
      if (listing.address && listing.address.trim() !== "" && 
          listing.geometry && listing.geometry.coordinates && 
          listing.geometry.coordinates.length === 2 && 
          !hasDefaultCoords) {
        skipped++;
        continue;
      }

      // Pick a random address
      const randomAddress = validAddresses[Math.floor(Math.random() * validAddresses.length)];

      // Geocode the address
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
          listing.address = randomAddress;
          listing.geometry = {
            type: "Point",
            coordinates: [Number(geoData[0].lon), Number(geoData[0].lat)]
          };
          await listing.save();
          console.log(`✅ Updated: "${listing.title}" with address: ${randomAddress}`);
          updated++;
        } else {
          // Try with a simpler version of the address (just city name)
          const simpleAddress = randomAddress.split(',')[0].trim();
          const simpleGeoResponse = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&accept-language=en&q=${encodeURIComponent(simpleAddress)}`,
            {
              headers: {
                'User-Agent': 'Wanderlust-App/1.0 (admin@wanderlust.com)'
              }
            }
          );
          const simpleGeoData = await simpleGeoResponse.json();
          
          if (simpleGeoData.length > 0) {
            listing.address = simpleGeoData[0].display_name;
            listing.geometry = {
              type: "Point",
              coordinates: [Number(simpleGeoData[0].lon), Number(simpleGeoData[0].lat)]
            };
            await listing.save();
            console.log(`✅ Updated: "${listing.title}" with address: ${simpleGeoData[0].display_name}`);
            updated++;
            await new Promise(resolve => setTimeout(resolve, 1000));
          } else {
            console.log(`⚠️  Could not geocode: ${randomAddress} for listing: ${listing.title}`);
            skipped++;
          }
        }

        // Add a small delay to respect Nominatim rate limits
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`❌ Error updating listing "${listing.title}":`, error.message);
        skipped++;
      }
    }

    console.log(`\n🎯 Summary:`);
    console.log(`   ✅ Updated: ${updated} listings`);
    console.log(`   ⏭️  Skipped: ${skipped} listings`);
    console.log(`\n✨ All done!`);

  } catch (err) {
    console.error("❌ Error:", err);
  } finally {
    mongoose.connection.close();
  }
}

addRandomAddresses();

