//backend/src/app.js
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import passport from "passport";
import { ApiResponse } from "./utils/ApiResponse.js";
import "./config/passport.js"; // Ensure passport configuration is loaded

const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true,
  })
);

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());
app.use(passport.initialize());
app.set("trust proxy", 2);
// Trust first proxy for secure cookies 1(cloudflare)+1(nginx) = 2

//routes import
import userRouter from "./routes/user.routes.js";
import videoRouter from "./routes/video.routes.js";
import healthcheckRouter from "./routes/healthcheck.routes.js";
import tweetRouter from "./routes/tweet.routes.js";
import playlistRouter from "./routes/playlist.routes.js";
import subscriptionRouter from "./routes/subscription.routes.js";
import commentRouter from "./routes/comment.routes.js";
import likeRouter from "./routes/like.routes.js";
import dashboardRouter from "./routes/dashboard.routes.js";
import authRouter from "./routes/auth.route.js";
import searchRouter from "./routes/search.route.js";
import exploreRouter from "./routes/explore.routes.js";
import feedbackRouter from "./routes/feedback.routes.js";

//routes declaration
app.use("/api/v1/users", userRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/videos", videoRouter);
app.use("/api/v1/healthcheck", healthcheckRouter);
app.use("/api/v1/tweets", tweetRouter);
app.use("/api/v1/subscriptions", subscriptionRouter);
app.use("/api/v1/comments", commentRouter);
app.use("/api/v1/likes", likeRouter);
app.use("/api/v1/playlist", playlistRouter);
app.use("/api/v1/playlists", playlistRouter);
app.use("/api/v1/dashboard", dashboardRouter);
app.use("/api/v1/search", searchRouter);
app.use("/api/v1/explore", exploreRouter);
app.use("/api/v1/feedback", feedbackRouter);

app.use((err, req, res, next) => {
  console.error("Express Error:", err);
  const statusCode = err.statusCode || (err.name === "MulterError" ? 400 : 500);

  return res.status(statusCode).json({
    ...new ApiResponse(
      statusCode,
      null,
      err.message || "Internal Server Error"
    ),
    errors: err.errors || [],
  });
});

export { app };
