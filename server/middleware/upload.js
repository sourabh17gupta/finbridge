const multer = require('multer');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]);

const maxFileSizeMb = Number(process.env.MAX_FILE_SIZE_MB || 5);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxFileSizeMb * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Unsupported file type. Only JPEG, PNG, and PDF are allowed.');
      err.statusCode = 400;
      return cb(err, false);
    }
    cb(null, true);
  },
});

function handleSingleUpload(fieldName) {
  return (req, res, next) => {
    upload.single(fieldName)(req, res, (err) => {
      if (err) {
        const status = err.statusCode || 400;
        return res.status(status).json({ error: err.message || 'File upload failed' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'No file provided' });
      }
      if (!req.file.buffer || req.file.size === 0 || req.file.buffer.length === 0) {
        return res.status(400).json({ error: 'Uploaded file is empty' });
      }
      next();
    });
  };
}

module.exports = { handleSingleUpload, ALLOWED_MIME_TYPES };
