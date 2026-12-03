import express from "express";
import { loginUserController, getUserByIdcontroller, editUserProfileController, changePasswordController } from "../Controllers/UserController.js";
import { verifyToken, ROLES } from "../helper/Auth.js";
import { loginLimiter, accountLimiter } from "../middleware/RateLimit.js";

const authRouter = express.Router();

/** The signed-in user may act on their own account. With `admins`, Admin and SuperAdmin may act on any account. */
const selfOnly = ({ admins = false } = {}) => (req, res, next) => {
    const me = String(req.user?.id ?? req.user?._id ?? "").toLowerCase();
    const target = String(req.params.id ?? "").toLowerCase();
    if (me && me === target) return next();
    if (admins && ROLES.ADMINS.includes(req.user?.role)) return next();
    return res.status(403).json({
        status: 403,
        message: "Forbidden: you can only change your own account",
    });
};

authRouter.post("/login", loginLimiter, loginUserController);
authRouter.get("/profile/:id", accountLimiter, verifyToken, selfOnly({ admins: true }), getUserByIdcontroller);
authRouter.put("/update/:id", accountLimiter, verifyToken, selfOnly({ admins: true }), editUserProfileController);
authRouter.put("/change-password/:id", accountLimiter, verifyToken, selfOnly(), changePasswordController);

export default authRouter;
