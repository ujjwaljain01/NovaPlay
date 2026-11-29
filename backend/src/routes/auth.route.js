//backend/src/routes/auth.route.js
import { Router } from "express";
import passport from "passport";
import { googleAuthCallback } from "../controllers/user.controller.js";

const router = Router();
const getClientLoginUrl = () =>
  `${(process.env.CLIENT_URL || "").replace(/\/$/, "")}/login`;

router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false,
  })
);

router.get(
  "/google/callback",
  passport.authenticate("google", {
    session: false,
    failureRedirect: getClientLoginUrl(),
  }),
  googleAuthCallback,
  (_err, _req, res, _next) => {
    return res.redirect(`${getClientLoginUrl()}?error=oauth_failed`);
  }
);

router.get("/login-failed", (req, res) => {
  res.status(401).json({
    success: false,
    message: "Google authentication failed.",
  });
});

export default router;
