const { cloudinary, configureCloudinary, isCloudinaryConfigured } = require('../config/cloudinary');

/**
 * Upload a document buffer to Cloudinary private (authenticated) media storage.
 * Falls back to a base64 data URI only when Cloudinary env vars are not configured
 * (e.g. local offline dev or unit tests without a custom uploader).
 */
async function uploadDocumentToCloudinary(buffer, { docType, applicationId, mimeType, originalFilename }, customUploader = null) {
  if (customUploader) {
    return customUploader(buffer, { docType, applicationId, mimeType, originalFilename });
  }

  if (!isCloudinaryConfigured()) {
    const base64 = buffer.toString('base64');
    return {
      publicId: `local-fallback/${applicationId}/${docType}-${Date.now()}`,
      url: `data:${mimeType};base64,${base64}`,
      resourceType: mimeType === 'application/pdf' ? 'raw' : 'image',
      isFallback: true,
    };
  }

  configureCloudinary();
  const folder = process.env.CLOUDINARY_FOLDER || 'finbridge/kyc-docs';
  const resourceType = mimeType === 'application/pdf' ? 'raw' : 'image';

  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${folder}/${applicationId}`,
        public_id: `${docType}-${Date.now()}`,
        resource_type: resourceType,
        type: 'authenticated',
        overwrite: true,
      },
      (error, res) => {
        if (error) return reject(error);
        resolve(res);
      }
    );
    stream.end(buffer);
  });

  return {
    publicId: result.public_id,
    url: result.secure_url,
    resourceType: result.resource_type || resourceType,
    isFallback: false,
  };
}

/**
 * Generate a time-limited signed URL for an authenticated Cloudinary asset.
 */
function getSignedDocumentUrl(publicId, fallbackUrl = '', resourceType = 'image') {
  if (!publicId || publicId.startsWith('local-fallback/') || !isCloudinaryConfigured()) {
    return fallbackUrl;
  }

  configureCloudinary();
  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 15; // 15 minutes
  return cloudinary.url(publicId, {
    type: 'authenticated',
    resource_type: resourceType,
    sign_url: true,
    expires_at: expiresAt,
    secure: true,
  });
}

module.exports = { uploadDocumentToCloudinary, getSignedDocumentUrl };
