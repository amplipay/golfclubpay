import { User, iEquals } from "../db/models.js";
import bcrypt from "bcryptjs";
import {
    commonMessage,
    errorMessages,
    notFount,
    requiredMessage,
} from "../Core/messages.js";
import { statusCodes } from "../Core/constant.js";
import { createResponse } from "../helper/responseHelper.js";
import { generateToken } from "../middleware/Auth.js";

/** The fields a user may change on their own profile. Role and password are never set here. */
const PROFILE_FIELDS = ["firstName", "lastName", "email", "phone", "address"];

const withoutPassword = (user) => {
    if (!user) return user;
    const safe = { ...user };
    delete safe.password;
    return safe;
};

/** Stored passwords must be bcrypt hashes. Anything else never matches: run scripts/hash-plaintext-passwords.js first. */
const passwordMatches = async (password, stored) => {
    if (typeof password !== "string" || typeof stored !== "string" || !stored.startsWith("$2")) return false;
    try {
        return await bcrypt.compare(password, stored);
    } catch {
        return false;
    }
};

export const loginUser = async (data) => {
    try {
        const email = String(data.email || "").trim().toLowerCase();
        const password = data.password;

        if (!email || !password) {
            return createResponse(
                statusCodes.BAD_REQ,
                'Email and Password is Required'
            );
        }

        const user = await User.findOne({ email: iEquals(email) });

        if (!user) {
            return createResponse(statusCodes.NOT_FOUND, notFount.USER);
        }

        if (!(await passwordMatches(password, user.password))) {
            return createResponse(
                statusCodes.UNAUTHORIZED,
                commonMessage.INVALID_PASSWORD
            );
        }

        const token = generateToken(user);
        return createResponse(
            statusCodes.CREATED,
            commonMessage.LOGIN_SUCCESS,
            withoutPassword(user),
            token
        );
    } catch (err) {
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

export const getUserById = async (id) => {
    try {
        const user = await User.findById(id);
        if (!user) {
            return createResponse(statusCodes.NOT_FOUND, 'User not found');
        }
        return createResponse(statusCodes.OK, commonMessage.SUCCESS, withoutPassword(user));
    } catch (err) {
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

export const editUserProfileData = async (id, data) => {
    try {
        const user = await User.findById(id);
        if (!user) {
            return createResponse(statusCodes.NOT_FOUND, 'User not found');
        }

        const update = {};
        for (const field of PROFILE_FIELDS) {
            if (data?.[field] !== undefined) update[field] = data[field];
        }
        if (update.email !== undefined) {
            update.email = String(update.email).trim().toLowerCase();
            if (!update.email) {
                return createResponse(statusCodes.BAD_REQ, 'Email is required');
            }
            const taken = await User.findOne({ email: iEquals(update.email) });
            if (taken && taken._id !== user._id) {
                return createResponse(statusCodes.BAD_REQ, 'That email is already used by another account');
            }
        }

        const updatedUser = await User.updateById(id, update);

        return createResponse(statusCodes.OK, 'Profile Data Updated Successfully', withoutPassword(updatedUser));
    } catch (err) {
        console.error("Error updating user profile:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

export const changePassword = async (id, data) => {
    try {
        const { currentPassword, newPassword } = data;

        if (!currentPassword || !newPassword) {
            return createResponse(statusCodes.BAD_REQ, 'Current password and new password are required');
        }

        const user = await User.findById(id);
        if (!user) {
            return createResponse(statusCodes.NOT_FOUND, 'User not found');
        }

        if (!(await passwordMatches(currentPassword, user.password))) {
            return createResponse(statusCodes.UNAUTHORIZED, 'Current password is incorrect');
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        await User.updateById(id, { password: hashedPassword });

        return createResponse(statusCodes.OK, 'Password changed successfully');
    } catch (err) {
        console.error("Error changing password:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};
