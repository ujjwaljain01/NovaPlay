import { Router } from "express";
import {
  addVideoToPlaylist,
  createPlaylist,
  deletePlaylist,
  getChannelPublicPlaylists,
  getPlaylistById,
  getUserPlaylists,
  getWatchLaterPlaylist,
  removeVideoFromPlaylist,
  reorderPlaylistVideos,
  updatePlaylist,
} from "../controllers/playlist.controller.js";
import { optionalVerifyJWT, verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router
  .route("/channel/:userId")
  .get(optionalVerifyJWT, getChannelPublicPlaylists);

router.route("/").post(verifyJWT, createPlaylist);
router.route("/watch-later").get(verifyJWT, getWatchLaterPlaylist);

router
  .route("/:playlistId")
  .get(verifyJWT, getPlaylistById)
  .patch(verifyJWT, updatePlaylist)
  .delete(verifyJWT, deletePlaylist);

router.route("/:playlistId/reorder").patch(verifyJWT, reorderPlaylistVideos);

router.route("/add/:videoId/:playlistId").patch(verifyJWT, addVideoToPlaylist);
router
  .route("/remove/:videoId/:playlistId")
  .patch(verifyJWT, removeVideoFromPlaylist);

router.route("/user/:userId").get(verifyJWT, getUserPlaylists);

export default router;
