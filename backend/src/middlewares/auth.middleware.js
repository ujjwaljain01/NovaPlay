import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asynchandler.js";
import jwt from "jsonwebtoken";

export const verifyJWT = asyncHandler(async (req, _, next) => {
  let token;

  try {
    token =
      req.cookies?.accessToken ||
      req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
      throw new ApiError(401, "Unauthorized Request");
    }

    console.log("1. verifyJWT started");
    console.log("2. Access token exists:", !!token);
    console.log("3. JWT secret exists:", !!process.env.ACCESS_TOKEN_SECRET);

    const decodeToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);

    console.log("4. JWT verified");

    const user = await User.findById(decodeToken?._id).select(
      "-password -refreshToken"
    );

    console.log("5. User fetched:", !!user);

    if (!user) {
      throw new ApiError(401, "Invalid Access Token");
    }

    req.user = user;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError
    ) {
      throw new ApiError(401, "Invalid or expired access token");
    }

    throw error;
  }

  next();
});

export const optionalVerifyJWT = asyncHandler(async (req, _, next) => {
  try {
    const token =
      req.cookies?.accessToken ||
      req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
      req.user = null;
      return next();
    }

    const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);

    const user = await User.findById(decodedToken?._id).select(
      "-password -refreshToken"
    );

    req.user = user || null;
  } catch {
    req.user = null;
  }

  return next();
});

