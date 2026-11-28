import multer from "multer";

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // 500 MB

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "public/temp");
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + "-" + file.originalname);
  },
});

const memoryStorage = multer.memoryStorage();

export const memoryUpload = (options = {}) =>
  multer({
    storage: memoryStorage,
    limits: { fileSize: 4 * 1024 * 1024, ...options },
  });

export const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

/**
 * Runs multer single-file parsing only for multipart requests so JSON R2 payloads pass through untouched.
 */
export const optionalSingleImageUpload = (fieldName) => (req, res, next) => {
  if (req.is("multipart/form-data")) {
    return upload.single(fieldName)(req, res, next);
  }
  return next();
};

/**
 * Runs multer multi-field parsing only for multipart requests on video asset updates.
 */
export const optionalVideoAssetsUpload = () => (req, res, next) => {
  if (req.is("multipart/form-data")) {
    return upload.fields([
      { name: "video", maxCount: 1 },
      { name: "thumbnail", maxCount: 1 },
    ])(req, res, next);
  }
  return next();
};
