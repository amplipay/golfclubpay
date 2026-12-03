import fs from "fs";
import crypto from "crypto";
import multer from "multer";
import path from "path";

/** Public images (plans, products, staff photos), served at /images. */
export const PUBLIC_UPLOAD_DIR = path.join(process.cwd(), "uploads", "images");
/** Government ID images. Never served statically: only through GET /api/files/gov-id/:name for signed-in staff. */
export const GOV_ID_DIR = path.join(process.cwd(), "uploads", "private", "gov-id");
/** The path saved on the record for a government ID image. */
export const govIdPath = (filename) => `/api/files/gov-id/${filename}`;

// The stored file's extension comes from its type, never from the uploaded name,
// so an upload can't become an .html page or land outside the upload folder.
const EXTENSIONS = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "text/csv": ".csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
};
const IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png"];

const fileHandler = () => {
  for (const dir of [PUBLIC_UPLOAD_DIR, GOV_ID_DIR]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }

  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, file.fieldname === "govId" ? GOV_ID_DIR : PUBLIC_UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
      cb(null, crypto.randomUUID() + EXTENSIONS[file.mimetype]);
    },
  });

  //file filtering and field filter
  const fileFilter = (req, file, cb) => {
    const allowed = file.fieldname === "govId" ? IMAGE_TYPES : Object.keys(EXTENSIONS);
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb({
        status: 400,
        message: file.fieldname === "govId"
          ? "Only .jpg, .jpeg, .png files are supported for ID images!"
          : "Only .jpg, .jpeg, .png, .csv files are supported!",
      });
    }
  };
  const upload = multer({
    storage: storage,
    limits: {
      fileSize: 50 * 1024 * 1024, //50MB
    },
    fileFilter: fileFilter,
  }).fields([
    { name: "planImage", maxCount: 1 },
    { name: "image", maxCount: 1 },
    { name: "govId", maxCount: 1 },
    { name: "staffProfileImg", maxCount: 1 },
    { name: "profileImage", maxCount: 1 },
    { name: "productImage", maxCount: 1 },

  ]);
  return upload;
};

export default fileHandler;
