//config/passport.js
import "dotenv/config";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { findOrLinkGoogleUser } from "../services/userOnboarding.service.js";

export const handleGoogleVerify = async (
  _accessToken,
  _refreshToken,
  profile,
  done,
  resolveUser = findOrLinkGoogleUser
) => {
  try {
    if (!profile) {
      return done(new Error("Failed to fetch profile from Google"), null);
    }

    const user = await resolveUser(profile);
    return done(null, user);
  } catch (error) {
    // Safely forward any unexpected authentication errors to the Express pipeline
    return done(error, null);
  }
};

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL:
        process.env.GOOGLE_CALLBACK_URL || "/api/v1/auth/google/callback",
      passReqToCallback: false, // Never rely on req.user session state inside OAuth verification
    },
    (accessToken, refreshToken, profile, done) =>
      handleGoogleVerify(accessToken, refreshToken, profile, done)
  )
);
