const mongoose = require("mongoose");

/**
 * Strict 24-hex ObjectId validation (mongoose.Types.ObjectId.isValid also
 * accepts arbitrary 12-character strings, which fail later with CastError).
 */
function isValidObjectId(value) {
  return (
    typeof value === "string" &&
    /^[a-fA-F0-9]{24}$/.test(value) &&
    mongoose.Types.ObjectId.isValid(value)
  );
}

module.exports = { isValidObjectId };
