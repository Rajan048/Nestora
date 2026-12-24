const Joi = require('joi');
const { ALL_AMENITIES } = require('./utils/amenities');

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