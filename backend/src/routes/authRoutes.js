import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import {
  SESSION_COOKIE,
  sessionCookieOptions,
} from "../utils/sessionCookie.js";

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sessionDurationMs = 7 * 24 * 60 * 60 * 1000;

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again later." },
});

function createSession(res, userId) {
  const token = jwt.sign({}, process.env.JWT_SECRET, {
    subject: userId.toString(),
    expiresIn: "7d",
  });
  res.cookie(SESSION_COOKIE, token, {
    ...sessionCookieOptions,
    maxAge: sessionDurationMs,
  });
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

router.post(
  "/signup",
  authRateLimit,
  asyncHandler(async (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: "Enter a name between 2 and 80 characters." });
    }
    if (!emailPattern.test(email) || email.length > 254) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({ error: "Password must be 8–72 characters long." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    let user;
    try {
      user = await User.create({ name, email, passwordHash });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ error: "An account with this email already exists." });
      }
      throw error;
    }

    createSession(res, user.id);
    return res.status(201).json({ user: publicUser(user) });
  })
);

router.post(
  "/login",
  authRateLimit,
  asyncHandler(async (req, res) => {
    const email =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!emailPattern.test(email) || !password) {
      return res.status(400).json({ error: "Enter your email and password." });
    }

    const user = await User.findOne({ email }).select("+passwordHash");
    const passwordMatches =
      user && (await bcrypt.compare(password, user.passwordHash));
    if (!passwordMatches) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }

    createSession(res, user.id);
    return res.json({ user: publicUser(user) });
  })
);

router.post("/logout", (_req, res) => {
  res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
  return res.json({ message: "Signed out." });
});

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) {
      res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
      return res.status(401).json({ error: "Please sign in to continue." });
    }
    return res.json({ user: publicUser(user) });
  })
);

export default router;
