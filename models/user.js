const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const passportLocalMongoose = require('passport-local-mongoose');

// user name and password itself defined by "passport-local-mongoose" .
const userSchema = new Schema({
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
    },
    firebaseUid: {
        type: String,
        unique: true,
        sparse: true,
    },
    authProvider: {
        type: String,
        enum: ["password", "google", "local"],
        default: "password",
    },
    emailVerified: {
        type: Boolean,
        default: false,
    },
    isHost: {
        type: Boolean,
        default: false,
    },
    activeMode: {
        type: String,
        enum: ["guest", "host"],
        default: "guest",
    },
    avatar: {
        type: String,
        default: "",
    },
    avatarFilename: {
        type: String,
        default: "",
    },
    phone: {
        type: String,
        default: "",
    },
    bio: {
        type: String,
        default: "",
    },
    isAdmin: {
        type: Boolean,
        default: false
    },
    wishlist: [
        {
            type: Schema.Types.ObjectId,
            ref: "Listing",
        }
    ],
    
});

userSchema.plugin(passportLocalMongoose);

module.exports = mongoose.model('User', userSchema);