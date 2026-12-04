import { rateLimit } from "express-rate-limit";

const limited = (message) => ({ status: 429, message });

/** Failed logins only: 20 per 15 minutes from one address. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limited("Too many failed logins. Please wait 15 minutes and try again."),
});

/** Account pages: 60 requests a minute from one address. */
export const accountLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limited("Too many requests. Please wait a minute and try again."),
});

/** Private files: 300 a minute from one address, so a list of customers can still show their IDs. */
export const fileLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limited("Too many requests. Please wait a minute and try again."),
});
