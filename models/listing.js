const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const Review = require("./review");
const { destroyCloudinaryByFilename } = require("../cloudConfig");

// LISTING SCHEMA
const listingSchema = new Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: String,

    image: {
        url: String,
        filename: String,
    },

    images: {
        type: [
            {
                url: { type: String, required: true },
                filename: { type: String, default: "" },
            },
        ],
        validate: {
            validator: function (arr) {
                return !arr || arr.length <= 4;
            },
            message: "A property can have at most 4 images.",
        },
        default: [],
    },

    price: {
        type: Number,
        min: 0
    },

    location: {
        type: String,
        trim: true
    },

    city: {
        type: String,
        trim: true
    },

    country: {
        type: String,
        trim: true
    },

    // 🌍 REQUIRED FOR MAP
    geometry: {
        type: {
            type: String,
            enum: ["Point"],
            default: "Point"
        },
        coordinates: {
            type: [Number], // [longitude, latitude]
            default: [77.1025, 28.7041] // Default: Delhi if no geocode
        }
    },

    address: {
        type: String,
        trim: true
    },


    nearbyPlaces: [String],

    amenities: {
        type: [String],
        default: []
    },

    category: {
        type: String,
        enum: [
            "trending",
            "rooms",
            "cities",
            "mountains",
            "castles",
            "pools",
            "camping",
            "farms",
            "arctic",
            "beach",
            "cabins",
            "urban",
            "historic",
            "lakeside"
        ],
        default: "trending",
        set: function (value) {
            if (!value) return "trending";
            const normalized = value.toLowerCase().trim();
            const categoryMap = {
                "trending": "trending",
                "rooms": "rooms",
                "iconic cities": "cities",
                "cities": "cities",
                "mountains": "mountains",
                "castles": "castles",
                "amazing pools": "pools",
                "pools": "pools",
                "camping": "camping",
                "farms": "farms",
                "arctic": "arctic",
                "beachfront": "beach",
                "beach": "beach",
                "cabins": "cabins",
                "urban stays": "urban",
                "urban": "urban",
                "historic": "historic",
                "lakeside": "lakeside"
            };
            return categoryMap[normalized] || "trending";
        }
    },

    reviews: [{
        type: Schema.Types.ObjectId,
        ref: "Review"
    }],

    owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    }
}, { timestamps: true });

// 🧹 Cleanup on Delete — Reviews + all Cloudinary images
listingSchema.post("findOneAndDelete", async function (listing) {
    if (!listing) return;

    // Delete connected reviews (non-fatal so the DB delete is never reported as failed)
    try {
        await Review.deleteMany({ _id: { $in: listing.reviews || [] } });
    } catch (err) {
        console.error("Review cleanup failed after listing delete:", err.message);
    }

    // Deduplicate filenames from both `images` and the legacy `image` field
    const filenames = new Set(
        (Array.isArray(listing.images) ? listing.images : [])
            .map((img) => img && img.filename)
            .filter(Boolean)
    );
    if (listing.image && listing.image.filename) {
        filenames.add(listing.image.filename);
    }

    for (const filename of filenames) {
        try {
            await destroyCloudinaryByFilename(filename);
            console.log("🗑 Cloudinary image deleted:", filename);
        } catch (err) {
            console.error("Cloudinary cleanup failed for", filename, err.message);
        }
    }
});

module.exports = mongoose.model("Listing", listingSchema);




















// const mongoose = require("mongoose");
// const Schema = mongoose.Schema;
// const Review = require("./review");
// const { cloudinary } = require("../cloudConfig");

// const listingSchema = new Schema({
//     title: {
//         type: String,
//         required: true,
//     },
//     description: String,
//     image: {
//         url: String,
//         filename: String,
//     },
//     price: Number,
//     location: String,
//     city: String,
//     country: String,
//     nearbyPlaces: [String],

//     category: {
//         type: String,
//         enum: [
//             "trending",
//             "rooms",
//             "cities",
//             "mountains",
//             "castles",
//             "pools",
//             "camping",
//             "farms",
//             "arctic",
//             "beach",
//             "cabins",
//             "urban",
//             "historic",
//             "lakeside"
//         ],
//         default: "trending",
//         set: function(value) {
//             if (!value) return "trending";
//             const normalized = value.toLowerCase().trim();
//             const categoryMap = {
//                 "trending": "trending",
//                 "rooms": "rooms",
//                 "iconic cities": "cities",
//                 "cities": "cities",
//                 "mountains": "mountains",
//                 "castles": "castles",
//                 "amazing pools": "pools",
//                 "pools": "pools",
//                 "camping": "camping",
//                 "farms": "farms",
//                 "arctic": "arctic",
//                 "beachfront": "beach",
//                 "beach": "beach",
//                 "cabins": "cabins",
//                 "urban stays": "urban",
//                 "urban": "urban",
//                 "historic": "historic",
//                 "lakeside": "lakeside",
//             };
//             return categoryMap[normalized] || "trending";
//         }
//     },

//     geometry: {
//         type: {
//             type: String,
//             enum: ['Point'],
//             default: 'Point'
//         },  
//         coordinates: {
//             type: [Number],
//             default: [77.1025, 28.7041] // Delhi default (lng, lat)
//         }
//     },



//     reviews: [{
//         type: Schema.Types.ObjectId,
//         ref: "Review",
//     }],

//     owner: {
//         type: Schema.Types.ObjectId,
//         ref: "User",
//     }
// });

// // Cleanup reviews + Cloudinary image on delete
// listingSchema.post("findOneAndDelete", async (listing) => {
//     if (!listing) return;

//     // Delete associated reviews
//     await Review.deleteMany({ _id: { $in: listing.reviews } });

//     // Delete Cloudinary image (if exists)
//     if (listing.image && listing.image.filename) {
//         await cloudinary.uploader.destroy(listing.image.filename);
//         console.log("🗑 Cloudinary image deleted:", listing.image.filename);
//     }
// });

// module.exports = mongoose.model("Listing", listingSchema);























// const mongoose = require("mongoose");
// const Schema = mongoose.Schema;
// const Review = require("./review.js");

// const listingSchema = new Schema({
//     title: {
//         type: String,
//         required: true,
//     },
//     description: {
//         type: String,
//     },
//     image: {
//         url: String,
//         filename: String,
//     },
//     price: {
//         type: Number,
//     },
//     location: {
//         type: String,
//     },
//     city: {
//         type: String,
//     },
//     country: {
//         type: String,
//     },
//     nearbyPlaces: [{
//         type: String
//     }],
//     category: {
//         type: String,
//         enum: [
//             "trending",
//             "rooms",
//             "cities",
//             "mountains",
//             "castles",
//             "pools",
//             "camping",
//             "farms",
//             "arctic",
//             "beach",
//             "cabins",
//             "urban",
//             "historic",
//             "lakeside"
//         ],
//         default: "trending",
//         set: function(value) {
//             if (!value) return "trending";
//             const normalized = String(value).toLowerCase().trim();
//             const categoryMap = {
//                 "trending": "trending",
//                 "rooms": "rooms",
//                 "iconic cities": "cities",
//                 "cities": "cities",
//                 "mountains": "mountains",
//                 "castles": "castles",
//                 "amazing pools": "pools",
//                 "pools": "pools",
//                 "camping": "camping",
//                 "farms": "farms",
//                 "arctic": "arctic",
//                 "beachfront": "beach",
//                 "beach": "beach",
//                 "cabins": "cabins",
//                 "urban stays": "urban",
//                 "urban": "urban",
//                 "historic": "historic",
//                 "lakeside": "lakeside"
//             };
//             return categoryMap[normalized] || "trending";
//         }
//     },
//     reviews: [
//         {
//             type: Schema.Types.ObjectId,
//             ref: "Review",
//         },
//     ],
//     owner: {
//         type: Schema.Types.ObjectId,
//         ref: "User",
//     }
// });

// // Pre-save hook to normalize category
// listingSchema.pre("save", function(next) {
//     if (this.category && typeof this.category === 'string') {
//         const normalized = this.category.toLowerCase();
//         const categoryMap = {
//             "trending": "trending",
//             "rooms": "rooms",
//             "iconic cities": "cities",
//             "cities": "cities",
//             "mountains": "mountains",
//             "castles": "castles",
//             "amazing pools": "pools",
//             "pools": "pools",
//             "camping": "camping",
//             "farms": "farms",
//             "arctic": "arctic",
//             "beachfront": "beach",
//             "beach": "beach",
//             "cabins": "cabins",
//             "urban stays": "urban",
//             "urban": "urban",
//             "historic": "historic",
//             "lakeside": "lakeside"
//         };
//         this.category = categoryMap[normalized] || "trending";
//     } else if (!this.category) {
//         this.category = "trending";
//     }
//     next();
// });

// listingSchema.post("findOneAndDelete", async(listing)=>{
//     if(listing){
//         await Review.deleteMany({_id: {$in: listing.reviews}});
//     }
// });

// const Listing = mongoose.model("Listing", listingSchema);

// module.exports = Listing;   




// const mongoose = require("mongoose");
// const Schema = mongoose.Schema;
// const Review = require("./review.js");

// const listingSchema = new Schema({
//     title: {
//         type: String,
//         required: true,
//     },
//     description: {
//         type: String,
//     },
//     image: {
//         url: String,
//         filename: String,
//     },
//     price: {
//         type: Number,
//     },
//     location: {
//         type: String,
//     },
//     country: {
//         type: String,
//     },
//     category: {
//         type: String,
//         enum: [
//             "Trending",
//             "Rooms",
//             "Iconic cities",
//             "Mountains",
//             "Castles",
//             "Amazing Pools",
//             "Camping",
//             "Farms",
//             "Arctic"
//         ],
//         required: true, // optional, remove if you want listings without category
//     },
//     reviews: [
//         {
//             type: Schema.Types.ObjectId,
//             ref: "Review",
//         },
//     ],
//     owner: {
//         type: Schema.Types.ObjectId,
//         ref: "User",
//     }
// });

// listingSchema.post("findOneAndDelete", async (listing) => {
//     if (listing) {
//         await Review.deleteMany({ _id: { $in: listing.reviews } });
//     }
// });

// const Listing = mongoose.model("Listing", listingSchema);

// module.exports = Listing;
