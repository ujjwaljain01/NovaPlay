import { ApiError } from "./ApiError.js";
import mongoose from "mongoose";

export const FEED_FILTERS = Object.freeze([
  "all",
  "recently_uploaded",
  "new_to_you",
  "watched",
]);

export const TWEET_FEED_FILTERS = Object.freeze([
  "all",
  "recently_uploaded",
]);

export const normalizeFeedFilter = (value, isAuthenticated = false) => {
  const filter = value ?? "all";
  if (typeof filter !== "string" || !FEED_FILTERS.includes(filter)) {
    throw new ApiError(400, "Invalid feed filter");
  }
  if (filter === "new_to_you" && !isAuthenticated) return "all";
  return filter;
};

export const normalizeTweetFeedFilter = (value) => {
  const filter = value ?? "all";
  if (typeof filter !== "string" || !TWEET_FEED_FILTERS.includes(filter)) {
    throw new ApiError(400, "Invalid tweet feed filter");
  }
  return filter;
};

export const parseFeedPagination = ({ page, limit, nextCursor }, maxLimit) => {
  const parsePositiveInteger = (value) => {
    if (typeof value !== "string" || !/^\d+$/.test(value)) return NaN;
    return Number(value);
  };
  const parsedLimit = limit === undefined ? 10 : parsePositiveInteger(limit);
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
    throw new ApiError(400, "Limit must be a positive integer");
  }
  if (parsedLimit > maxLimit) {
    throw new ApiError(400, `Limit cannot exceed ${maxLimit}`);
  }

  const parsedPage = page === undefined ? undefined : parsePositiveInteger(page);
  if (parsedPage !== undefined && (!Number.isInteger(parsedPage) || parsedPage < 1)) {
    throw new ApiError(400, "Page must be a positive integer");
  }
  if (nextCursor && page !== undefined) {
    throw new ApiError(400, "Use either page or nextCursor pagination");
  }
  if (nextCursor && !mongoose.isValidObjectId(nextCursor)) {
    throw new ApiError(400, "Invalid cursor");
  }

  return {
    limit: parsedLimit,
    page: parsedPage,
    nextCursor: nextCursor || undefined,
    skip: parsedPage ? (parsedPage - 1) * parsedLimit : 0,
  };
};

export const emptyFeedPage = () => ({
  docs: [],
  nextCursor: null,
  hasNextPage: false,
});

export const sliceOrderedIds = (ids, pagination) => {
  let remaining = ids;
  if (pagination?.nextCursor) {
    const cursorIndex = remaining.findIndex(
      (id) => id.toString() === pagination.nextCursor
    );
    if (cursorIndex < 0) {
      throw new ApiError(400, "Invalid cursor");
    }
    remaining = remaining.slice(cursorIndex + 1);
  } else if (pagination?.page) {
    remaining = remaining.slice(pagination.skip);
  }
  return remaining;
};
