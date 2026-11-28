import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyFeedPage,
  normalizeFeedFilter,
  normalizeTweetFeedFilter,
  parseFeedPagination,
  sliceOrderedIds,
} from "../src/utils/feedFilters.js";

test("normalizes supported and anonymous feed filters", () => {
  assert.equal(normalizeFeedFilter(undefined), "all");
  assert.equal(normalizeFeedFilter("new_to_you"), "all");
  assert.equal(normalizeFeedFilter("new_to_you", true), "new_to_you");
  assert.equal(normalizeFeedFilter("watched"), "watched");
  assert.throws(() => normalizeFeedFilter("topics"), { statusCode: 400 });
});

test("normalizes tweet feed filters and rejects watched/new_to_you", () => {
  assert.equal(normalizeTweetFeedFilter(undefined), "all");
  assert.equal(normalizeTweetFeedFilter("all"), "all");
  assert.equal(normalizeTweetFeedFilter("recently_uploaded"), "recently_uploaded");
  assert.throws(() => normalizeTweetFeedFilter("watched"), { statusCode: 400 });
  assert.throws(() => normalizeTweetFeedFilter("new_to_you"), { statusCode: 400 });
  assert.throws(() => normalizeTweetFeedFilter("topics"), { statusCode: 400 });
});

test("validates page and cursor pagination inputs", () => {
  assert.deepEqual(parseFeedPagination({ page: "3", limit: "8" }, 50), {
    limit: 8, page: 3, nextCursor: undefined, skip: 16,
  });
  assert.throws(() => parseFeedPagination({ page: "0" }, 50), { statusCode: 400 });
  assert.throws(() => parseFeedPagination({ page: "2x" }, 50), { statusCode: 400 });
  assert.throws(() => parseFeedPagination({ page: "2", nextCursor: "id" }, 50), { statusCode: 400 });
  assert.throws(() => parseFeedPagination({ nextCursor: "invalid" }, 50), { statusCode: 400 });
});

test("slices ordered watched IDs by cursor or page skip without double skipping", () => {
  const ids = ["id1", "id2", "id3", "id4", "id5"];
  assert.deepEqual(sliceOrderedIds(ids, { nextCursor: "id2" }), ["id3", "id4", "id5"]);
  assert.deepEqual(sliceOrderedIds(ids, { page: 2, skip: 2 }), ["id3", "id4", "id5"]);
  assert.deepEqual(sliceOrderedIds(ids, { nextCursor: "id5" }), []);
  assert.throws(() => sliceOrderedIds(ids, { nextCursor: "missing" }), { statusCode: 400 });
});

test("builds the standard empty cursor payload", () => {
  assert.deepEqual(emptyFeedPage(), { docs: [], nextCursor: null, hasNextPage: false });
});
