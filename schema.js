const Joi = require('joi');
const { ALL_AMENITIES } = require('./utils/amenities');

// Only these form fields may be written to a Listing from user-submitted bodies.
// Ownership, reviews, and geometry are managed by the server, never by the client.
const LISTING_FORM_FIELDS = [
    "title",
    "description",
    "address",
    "location",
    "city",
    "country",
    "lat",
    "lon",
    "price",
    "category",
    "nearbyPlaces",
    "amenities",
    "image",
];

function pickListingFields(body) {
    const source = body && typeof body === "object" ? body : {};
    const picked = {};
    for (const key of LISTING_FORM_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(source, key)) {
            picked[key] = source[key];
        }
    }
    return picked;
}

module.exports.LISTING_FORM_FIELDS = LISTING_FORM_FIELDS;
module.exports.pickListingFields = pickListingFields;

module.exports.listingSchema = Joi.object({
    listing: Joi.object({
        title: Joi.string().required(),
        description: Joi.string().required(),
        address: Joi.string().allow('', null).optional(),
        location: Joi.string().allow('', null).optional(),
        city: Joi.string().allow('', null).optional(),
        country: Joi.string().allow('', null).optional(),
        lat: Joi.number().allow('', null).optional(),
        lon: Joi.number().allow('', null).optional(),
        price: Joi.number().required().min(0),
        category: Joi.string().valid(
            "trending", "rooms", "cities", "mountains", "castles", 
            "pools", "camping", "farms", "arctic", "beach", 
            "cabins", "urban", "historic", "lakeside"
        ).default("trending"),
        nearbyPlaces: Joi.string().allow('', null),
        amenities: Joi.alternatives().try(
            Joi.array().items(Joi.string().valid(...ALL_AMENITIES)),
            Joi.string().valid(...ALL_AMENITIES)
        ).allow('', null).optional(),
        image: Joi.string().allow('', null)
    }).required()
});

module.exports.reviewSchema = Joi.object({
    review: Joi.object({
        rating: Joi.number().required().min(1).max(5),
        comment: Joi.string().required()
    }).required(),

})