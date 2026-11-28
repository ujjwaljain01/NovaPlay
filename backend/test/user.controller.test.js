import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import userRouter from "../src/routes/user.routes.js";
import { User } from "../src/models/user.model.js";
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

  assert.ok(
    getRouteLayer("/get-upload-url").some(
      (entry) => entry.name === "generateUploadUrl"
    )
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

test("safeDeleteAsset skips Cloudinary and R2 deletion when publicId is empty", async () => {
  let cloudinaryCalled = 0;
  let r2Called = 0;

  const deps = {
    deleteFromCloudinary: async () => {
      cloudinaryCalled += 1;
    },
    deleteFromR2: async () => {
      r2Called += 1;
    },
  };

  assert.equal(await safeDeleteAsset("", "image", deps), null);
  assert.equal(await safeDeleteAsset("   ", "image", deps), null);
  assert.equal(await safeDeleteAsset(null, "image", deps), null);
  assert.equal(await safeDeleteAsset(undefined, "image", deps), null);
  assert.equal(cloudinaryCalled, 0);
  assert.equal(r2Called, 0);

  await safeDeleteAsset("legacy-cloudinary-id", "image", deps);
  assert.equal(cloudinaryCalled, 1);

  await safeDeleteAsset("user/avatars/123.png", "image", deps);
  assert.equal(r2Called, 1);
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
