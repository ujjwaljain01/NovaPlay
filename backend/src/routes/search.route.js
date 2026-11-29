import { Router } from "express";
import { globalSearch } from "../controllers/search.controller.js";
import { optionalVerifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

// Dedicated global endpoint path
router.route("/").get(optionalVerifyJWT, globalSearch);

export default router;
