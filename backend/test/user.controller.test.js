import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import userRouter from "../src/routes/user.routes.js";
import { User } from "../src/models/user.model.js";
import { verifyJWT } from "../src/middlewares/auth.middleware.js";
import {
  registerUser,
  updateUserAvatar,
  updateUserCoverImage,
} from "../src/controllers/user.controller.js";
import {
  registerUserAccount,
  findOrLinkGoogleUser,
} from "../src/services/userOnboarding.service.js";
import {
  safeDeleteAsset,
  resolveUploadedImage,
} from "../src/services/mediaStorage.service.js";
import { updateUserProfileMedia } from "../src/services/profileMedia.service.js";

const oid = (hexSuffix) =>
  new mongoose.Types.ObjectId(hexSuffix.padStart(24, "0"));

test("User schema treats avatar, coverImage, and publicIds as optional defaulting to empty string", () => {
  const user = new User({
    fullName: "Alex Rivera",
    username: "alex_rivera",
    email: "alex@example.com",
    password: "Password123!",
  });

  assert.equal(user.validateSync(), undefined);
  assert.equal(user.avatar, "");
  assert.equal(user.coverImage, "");
  assert.equal(user.avatarPublicId, "");
  assert.equal(user.coverImagePublicId, "");
});

test("userRouter exposes /register, /avatar, and /coverImage without generateUploadUrl blocking handlers", () => {
  const getRouteLayer = (path) => {
    const layer = userRouter.stack.find((item) => item.route?.path === path);
    assert.ok(layer, `Expected route ${path} to exist`);
    return layer.route.stack;
  };

  const registerStack = getRouteLayer("/register");
  assert.equal(registerStack.length, 1);
  assert.equal(registerStack[0].handle, registerUser);

  const avatarStack = getRouteLayer("/avatar");
  assert.ok(!avatarStack.some((entry) => entry.name === "generateUploadUrl"));
  assert.equal(avatarStack.at(-1).handle, updateUserAvatar);

  const coverStack = getRouteLayer("/coverImage");
  assert.ok(!coverStack.some((entry) => entry.name === "generateUploadUrl"));
  assert.equal(coverStack.at(-1).handle, updateUserCoverImage);

  const getUploadLayer = getRouteLayer("/get-upload-url");
  assert.ok(getUploadLayer.some((entry) => entry.handle === verifyJWT));
  assert.ok(getUploadLayer.some((entry) => entry.name === "generateUploadUrl"));

  const fallbackLayer = getRouteLayer("/upload-fallback");
  assert.ok(fallbackLayer.some((entry) => entry.handle === verifyJWT));
  assert.ok(
    fallbackLayer.some((entry) => entry.name === "uploadFallbackHandler")
  );
});

test("registerUserAccount registers user with only fullName, username, email, and password", async () => {
  const createdId = oid("101");
  let createdDoc = null;
  let playlistArgs = null;

  const UserModel = {
    findOne: async () => null,
    create: async (doc) => {
      createdDoc = { _id: createdId, ...doc };
      return createdDoc;
    },
    findById: () => ({
      select: async () => ({
        _id: createdId,
        fullName: createdDoc.fullName,
        username: createdDoc.username,
        email: createdDoc.email,
        avatar: createdDoc.avatar,
        coverImage: createdDoc.coverImage,
      }),
    }),
  };

  const PlaylistModel = {
    findOneAndUpdate: async (filter, update) => {
      playlistArgs = { filter, update };
      return {};
    },
  };

  const result = await registerUserAccount(
    {
      fullName: "  Alex Rivera ",
      username: "Alex_Rivera",
      email: "Alex@Example.com",
      password: "Password123!",
    },
    { UserModel, PlaylistModel }
  );

  assert.equal(result.username, "alex_rivera");
  assert.equal(result.email, "alex@example.com");
  assert.equal(result.avatar, "");
  assert.equal(result.coverImage, "");
  assert.equal(createdDoc.avatarPublicId, "");
  assert.equal(createdDoc.coverImagePublicId, "");
  assert.equal(playlistArgs.filter.systemType, "watch_later");
});

test("registerUserAccount rejects missing required fields and duplicates", async () => {
  const UserModel = {
    findOne: async () => ({ _id: oid("202") }),
  };

  await assert.rejects(
    () =>
      registerUserAccount(
        { fullName: "Alex", username: "", email: "a@b.com", password: "pw" },
        { UserModel, PlaylistModel: {} }
      ),
    (err) => err.statusCode === 400
  );

  await assert.rejects(
    () =>
      registerUserAccount(
        {
          fullName: "Alex",
          username: "alex",
          email: "a@b.com",
          password: "Password123!",
        },
        { UserModel, PlaylistModel: {} }
      ),
    (err) => err.statusCode === 409
  );
});

test("safeDeleteAsset deletes R2 keys and skips empty or legacy non-R2 publicIds without Cloudinary", async () => {
  let r2Deleted = [];

  const deps = {
    deleteFromR2: async (key) => {
      r2Deleted.push(key);
      return { ok: true };
    },
  };

  assert.equal(await safeDeleteAsset("", "image", deps), null);
  assert.equal(await safeDeleteAsset("   ", "image", deps), null);
  assert.equal(await safeDeleteAsset(null, "image", deps), null);
  assert.equal(await safeDeleteAsset(undefined, "image", deps), null);
  assert.equal(await safeDeleteAsset("legacy-cloudinary-id", "image", deps), null);
  assert.equal(r2Deleted.length, 0);

  await safeDeleteAsset("user/avatars/123.png", "image", deps);
  await safeDeleteAsset("videos/thumbnails/456.jpg", "image", deps);
  assert.deepEqual(r2Deleted, [
    "user/avatars/123.png",
    "videos/thumbnails/456.jpg",
  ]);
});

test("resolveUploadedImage uses direct R2 metadata or uploads multipart file via uploadToR2", async () => {
  let r2UploadArgs = null;
  const uploaded = await resolveUploadedImage(
    {
      filePath: "/tmp/avatar.png",
      contentType: "image/png",
      originalName: "avatar.png",
      uploadType: "avatar",
      missingMessage: "missing",
      uploadErrorMessage: "error",
    },
    {
      uploadToR2: async (args) => {
        r2UploadArgs = args;
        return {
          url: "https://cdn.example.com/user/avatars/avatar.png",
          publicId: "user/avatars/avatar.png",
        };
      },
    }
  );

  assert.equal(r2UploadArgs.uploadType, "avatar");
  assert.equal(uploaded.publicId, "user/avatars/avatar.png");
  assert.equal(uploaded.url, "https://cdn.example.com/user/avatars/avatar.png");
});

test("updateUserProfileMedia skips deletion when previous publicId is empty and deletes when non-empty", async () => {
  const userId = oid("303");
  const deletedIds = [];
  let savedSetPayload = null;

  const makeDeps = (previousUser) => ({
    UserModel: {
      findById: async () => previousUser,
      findByIdAndUpdate: (_id, update) => {
        savedSetPayload = update.$set;
        return {
          select: async () => ({
            _id: userId,
            ...previousUser,
            ...update.$set,
          }),
        };
      },
    },
    resolveUploadedImage: async ({ bodyUrl, bodyPublicId }) =>
      resolveUploadedImage({
        bodyUrl,
        bodyPublicId,
        uploadType: "avatar",
        missingMessage: "missing",
        uploadErrorMessage: "error",
      }),
    safeDeleteAsset: async (publicId) => {
      if (publicId && publicId.trim() !== "") {
        deletedIds.push(publicId);
      }
    },
  });

  const firstAvatarUpdate = await updateUserProfileMedia(
    {
      userId,
      mediaKey: "avatar",
      body: {
        avatar: "https://cdn.example.com/a1.png",
        avatarPublicId: "user/avatars/a1.png",
      },
    },
    makeDeps({ avatar: "", avatarPublicId: "" })
  );

  assert.equal(deletedIds.length, 0);
  assert.deepEqual(savedSetPayload, {
    avatar: "https://cdn.example.com/a1.png",
    avatarPublicId: "user/avatars/a1.png",
  });
  assert.equal(firstAvatarUpdate.user.avatar, "https://cdn.example.com/a1.png");

  const coverReplacement = await updateUserProfileMedia(
    {
      userId,
      mediaKey: "coverImage",
      body: {
        coverImage: "https://cdn.example.com/c2.png",
        coverImagePublicId: "user/coverImages/c2.png",
      },
    },
    makeDeps({
      coverImage: "https://old.example.com/c1.png",
      coverImagePublicId: "old_cover_cloudinary_id",
    })
  );

  assert.deepEqual(deletedIds, ["old_cover_cloudinary_id"]);
  assert.equal(
    coverReplacement.user.coverImagePublicId,
    "user/coverImages/c2.png"
  );
});

test("findOrLinkGoogleUser preserves new Google user creation and verified email account linking", async () => {
  const newUserId = oid("404");
  let createdGoogleUser = null;
  let playlistEnsured = false;

  const newUserResult = await findOrLinkGoogleUser(
    {
      id: "google-sub-1",
      displayName: "Google Creator",
      emails: [{ value: "creator@gmail.com" }],
      photos: [{ value: "https://lh3.googleusercontent.com/avatar.jpg" }],
      _json: { email_verified: true },
    },
    {
      UserModel: {
        findOne: async () => null,
        create: async (doc) => {
          createdGoogleUser = { _id: newUserId, ...doc };
          return createdGoogleUser;
        },
      },
      PlaylistModel: {
        findOneAndUpdate: async () => {
          playlistEnsured = true;
          return {};
        },
      },
    }
  );

  assert.equal(newUserResult.googleId, "google-sub-1");
  assert.equal(playlistEnsured, true);

  let savedLinked = false;
  const existingUser = {
    _id: oid("405"),
    email: "creator@gmail.com",
    avatar: "",
    googleId: undefined,
    save: async () => {
      savedLinked = true;
    },
  };

  const linkedUser = await findOrLinkGoogleUser(
    {
      id: "google-sub-2",
      displayName: "Google Creator",
      emails: [{ value: "creator@gmail.com" }],
      photos: [{ value: "https://lh3.googleusercontent.com/avatar2.jpg" }],
      _json: { email_verified: true },
    },
    {
      UserModel: {
        findOne: async () => existingUser,
      },
      PlaylistModel: {},
    }
  );

  assert.equal(savedLinked, true);
  assert.equal(linkedUser.googleId, "google-sub-2");
  assert.equal(
    linkedUser.avatar,
    "https://lh3.googleusercontent.com/avatar2.jpg"
  );
});
