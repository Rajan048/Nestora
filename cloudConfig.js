const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET,
  secure: true,
});

const CLOUDINARY_FOLDER = "nestora_DEV";
const PROFILE_AVATAR_FOLDER = "nestora/profiles";
const UPLOAD_TIMEOUT_MS = 60000;

function uploadBufferToCloudinary(file, options = {}) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder || CLOUDINARY_FOLDER,
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
        timeout: UPLOAD_TIMEOUT_MS,
        transformation: [{ quality: "auto" }],
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }
        return resolve({
          url: result.secure_url || result.url,
          filename: result.public_id,
        });
      }
    );

    uploadStream.end(file.buffer);
  });
}

async function uploadFilesParallel(files) {
  if (!Array.isArray(files) || files.length === 0) {
    return [];
  }

  const results = await Promise.allSettled(
    files.map((file) => uploadBufferToCloudinary(file))
  );

  const succeeded = [];
  let firstError = null;

  for (const r of results) {
    if (r.status === "fulfilled") {
      succeeded.push(r.value);
    } else if (!firstError) {
      firstError = r.reason;
    }
  }

  if (firstError) {
    // Clean up any partial uploads so no orphaned files remain in Cloudinary
    await cleanupUploadedImages(succeeded);
    throw firstError;
  }

  return succeeded;
}

async function destroyCloudinaryByFilename(filename) {
  if (!filename) return;
  try {
    await cloudinary.uploader.destroy(filename);
  } catch (err) {
    console.warn("Error deleting image from cloudinary:", err.message || err);
  }
}

async function cleanupUploadedImages(images) {
  if (!Array.isArray(images) || images.length === 0) return;
  await Promise.all(
    images.map((img) => destroyCloudinaryByFilename(img.filename))
  );
}

module.exports = {
  cloudinary,
  PROFILE_AVATAR_FOLDER,
  uploadBufferToCloudinary,
  uploadFilesParallel,
  destroyCloudinaryByFilename,
  cleanupUploadedImages,
};
