const fs = require('fs');
const path = require('path');
const cloudinary = require('cloudinary').v2;

const UPLOADS_ROOT = path.resolve(__dirname, '..', '..', 'uploads');

const isConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );

const isLocalFallbackEnabled = () => process.env.PHOTO_STORAGE_LOCAL_FALLBACK === 'true';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

exports.UPLOADS_ROOT = UPLOADS_ROOT;

exports.uploadPhoto = async (photoBuffer, publicId, contentType = 'image/jpeg') => {
  if (!isConfigured()) {
    if (isLocalFallbackEnabled()) {
      const ext = contentType === 'image/png' ? 'png' : 'jpg';
      const safeRelPath = `${publicId.replace(/[^A-Za-z0-9_/-]/g, '_')}.${ext}`;
      const targetPath = path.resolve(UPLOADS_ROOT, safeRelPath);
      if (!targetPath.startsWith(UPLOADS_ROOT + path.sep)) {
        const error = new Error('Invalid photo path');
        error.statusCode = 400;
        throw error;
      }
      await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
      await fs.promises.writeFile(targetPath, photoBuffer);
      return {
        url: `/uploads/${safeRelPath}`,
        publicId,
        width: undefined,
        height: undefined,
        bytes: photoBuffer.length,
      };
    }

    const error = new Error('Photo storage is not configured');
    error.statusCode = 503;
    throw error;
  }

  try {
    const result = await cloudinary.uploader.upload(
      `data:${contentType};base64,${photoBuffer.toString('base64')}`,
      {
        public_id: publicId,
        folder: 'rodic_assignment/rfi_photos',
        overwrite: false,
        unique_filename: false,
        transformation: [{ width: 1920, crop: 'limit', quality: 'auto:good', fetch_format: 'auto' }],
      }
    );
    return {
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
      bytes: result.bytes,
    };
  } catch (cause) {
    const error = new Error('Photo upload failed');
    error.statusCode = 502;
    error.cause = cause;
    throw error;
  }
};
