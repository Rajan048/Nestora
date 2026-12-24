const AMENITY_CATEGORIES = [
  {
    name: "Wi-Fi & Technology",
    icon: "wifi",
    amenities: ["Free WiFi", "Smart TV", "Cable TV", "Dedicated Workspace"]
  },
  {
    name: "Comfort & Convenience",
    icon: "wind",
    amenities: ["Air Conditioning", "Heating", "Fan", "Room Service", "Daily Housekeeping", "Laundry Service", "24-hour Front Desk", "Elevator"]
  },
  {
    name: "Safety & Security",
    icon: "shield-check",
    amenities: ["CCTV Surveillance", "Fire Extinguishers", "Smoke Detectors", "First Aid Kit", "Security Personnel", "Secure Parking"]
  },
  {
    name: "Food & Dining",
    icon: "utensils",
    amenities: ["Restaurant", "Breakfast Available", "Kitchen", "Refrigerator", "Microwave", "Electric Kettle", "Dining Area", "Room Dining"]
  },
  {
    name: "Bathroom & Bedroom",
    icon: "bath",
    amenities: ["Private Bathroom", "Hot Water", "Bathtub", "Hair Dryer", "Fresh Towels", "Premium Bedding"]
  },
  {
    name: "Outdoor & Recreation",
    icon: "trees",
    amenities: ["Swimming Pool", "Terrace", "Garden", "Balcony", "Fitness Centre", "Spa", "Children's Play Area", "BBQ Facilities"]
  },
  {
    name: "Parking & Accessibility",
    icon: "car",
    amenities: ["Free Parking", "Paid Parking", "Wheelchair Accessible", "Accessible Entrance"]
  },
  {
    name: "Property Policies",
    icon: "check-circle",
    amenities: ["Non-Smoking Rooms", "Family Rooms", "Pet-Friendly", "Couples Friendly"]
  }
];

const ALL_AMENITIES = AMENITY_CATEGORIES.flatMap(cat => cat.amenities);

const AMENITY_LOOKUP = new Map(
  ALL_AMENITIES.map(name => [name.toLowerCase().trim(), name])
);

const AMENITY_ICONS = {
  "free wifi": "wifi",
  "smart tv": "tv",
  "cable tv": "tv",
  "dedicated workspace": "laptop",
  "air conditioning": "snowflake",
  "heating": "flame",
  "fan": "fan",
  "room service": "concierge-bell",
  "daily housekeeping": "sparkles",
  "laundry service": "shirt",
  "24-hour front desk": "clock",
  "elevator": "chevrons-up-down",
  "cctv surveillance": "camera",
  "fire extinguishers": "flame",
  "smoke detectors": "smoke",
  "first aid kit": "briefcase-medical",
  "security personnel": "shield-check",
  "secure parking": "car",
  "restaurant": "utensils",
  "breakfast available": "coffee",
  "kitchen": "cooking-pot",
  "refrigerator": "refrigerator",
  "microwave": "microwave",
  "electric kettle": "coffee",
  "dining area": "utensils",
  "room dining": "utensils-crossed",
  "private bathroom": "bath",
  "hot water": "droplets",
  "bathtub": "bath",
  "hair dryer": "wind",
  "fresh towels": "layers",
  "premium bedding": "bed-double",
  "swimming pool": "waves",
  "terrace": "sun",
  "garden": "flower-2",
  "balcony": "sun",
  "fitness centre": "dumbbell",
  "spa": "sparkles",
  "children's play area": "baby",
  "bbq facilities": "flame",
  "free parking": "car",
  "paid parking": "circle-dollar-sign",
  "wheelchair accessible": "accessibility",
  "accessible entrance": "door-open",
  "non-smoking rooms": "ban",
  "family rooms": "users",
  "pet-friendly": "paw-print",
  "couples friendly": "heart"
};

function getAmenityIcon(amenityName) {
  return AMENITY_ICONS[String(amenityName || "").toLowerCase().trim()] || "check";
}

// Accepts an array or comma-separated string and returns only valid, unique canonical amenity names.
function sanitizeAmenities(input) {
  const rawList = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? input.split(",")
      : [];

  const seen = new Set();
  const cleaned = [];
  for (const item of rawList) {
    const canonical = AMENITY_LOOKUP.get(String(item || "").toLowerCase().trim());
    if (canonical && !seen.has(canonical)) {
      seen.add(canonical);
      cleaned.push(canonical);
    }
  }
  return cleaned;
}

module.exports = {
  AMENITY_CATEGORIES,
  ALL_AMENITIES,
  getAmenityIcon,
  sanitizeAmenities
};
