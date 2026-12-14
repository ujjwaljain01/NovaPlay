import { Router } from "express";
import {
  completeVideoUpload,
  deleteVideo,
  generateRawVideoUploadUrl,
  getAllVideos,
  getMyVideos,
  getVideoById,
  getVideoStatus,
  publishVideo,
  retryVideoTranscode,
  togglePublishStatus,
  updateVideo,
  updateVideoDetails,
  updateVideoAssets,
  incrementViews,
} from "../controllers/video.controller.js";
import { optionalVideoAssetsUpload } from "../middlewares/multer.middleware.js";
import { verifyJWT, optionalVerifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router
  .route("/")
  .get(optionalVerifyJWT, getAllVideos)
  .post(verifyJWT, publishVideo);

router.route("/upload-url").post(verifyJWT, generateRawVideoUploadUrl);

router.route("/my-videos").get(verifyJWT, getMyVideos);

router.route("/:videoId/upload-complete").post(verifyJWT, completeVideoUpload);
router.route("/:videoId/enqueue").post(verifyJWT, completeVideoUpload);
router.route("/:videoId/status").get(verifyJWT, getVideoStatus);
router.route("/:videoId/retry").post(verifyJWT, retryVideoTranscode);

router
  .route("/:videoId")
  .get(optionalVerifyJWT, getVideoById)
  .patch(verifyJWT, updateVideo)
  .delete(verifyJWT, deleteVideo);

router.route("/:videoId/details").patch(verifyJWT, updateVideoDetails);

router
  .route("/:videoId/assets")
  .patch(verifyJWT, optionalVideoAssetsUpload(), updateVideoAssets);

router.route("/:videoId/toggle-publish").patch(verifyJWT, togglePublishStatus);

router.route("/:videoId/increment-views").patch(incrementViews);

export default router;
