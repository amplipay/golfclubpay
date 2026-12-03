import express from "express";
import { verifyToken, authorizeRoles, ROLES } from "../helper/Auth.js";
import { GOV_ID_DIR } from "../middleware/FileHandler.js";
import { fileLimiter } from "../middleware/RateLimit.js";

const fileRouter = express.Router();

fileRouter.use(fileLimiter);
fileRouter.use(verifyToken);
fileRouter.use(authorizeRoles(...ROLES.OPERATIONS));

// Government ID images, for signed-in staff only. Names are the random ones FileHandler gives.
fileRouter.get("/gov-id/:name", (req, res) => {
  const { name } = req.params;
  if (!/^[0-9a-f-]{36}\.(jpg|png)$/.test(name)) {
    return res.status(404).json({ status: 404, message: "File not found" });
  }
  res.set("Cache-Control", "private, no-store");
  res.set("X-Content-Type-Options", "nosniff");
  // `root` keeps the file inside the ID folder whatever the name holds.
  return res.sendFile(name, { root: GOV_ID_DIR, dotfiles: "deny" }, (err) => {
    if (err && !res.headersSent) res.status(404).json({ status: 404, message: "File not found" });
  });
});

export default fileRouter;
