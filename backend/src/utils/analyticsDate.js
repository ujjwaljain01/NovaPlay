const RANGE_TO_DAYS = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

export const ANALYTICS_RANGES = Object.keys(RANGE_TO_DAYS);
export const ANALYTICS_GRANULARITIES = ["day", "week"];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Returns UTC midnight (00:00:00.000Z) for the given Date.
 */
export function getUtcDayStart(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
}

/**
 * Returns UTC midnight of the Monday starting the ISO week containing input.
 */
export function getUtcWeekStart(input = new Date()) {
  const dayStart = getUtcDayStart(input);
  const isoDay = dayStart.getUTCDay() || 7;
  return new Date(dayStart.getTime() - (isoDay - 1) * MS_PER_DAY);
}

/**
 * Builds contiguous zero-filled UTC bucket definitions for the analytics window.
 */
export function buildAnalyticsWindow({
  range = "30d",
  granularity = "day",
  now = new Date(),
} = {}) {
  const days = RANGE_TO_DAYS[range];
  if (!days) {
    throw new Error(`Unsupported analytics range: ${range}`);
  }
  if (!ANALYTICS_GRANULARITIES.includes(granularity)) {
    throw new Error(`Unsupported analytics granularity: ${granularity}`);
  }

  const endDate = getUtcDayStart(now);
  const startDate = new Date(endDate.getTime() - (days - 1) * MS_PER_DAY);
  const queryEndDate = new Date(endDate.getTime() + MS_PER_DAY - 1);

  const buckets = [];
  if (granularity === "day") {
    for (let i = 0; i < days; i += 1) {
      const bucketDate = new Date(startDate.getTime() + i * MS_PER_DAY);
      buckets.push(bucketDate.toISOString());
    }
  } else {
    const firstWeek = getUtcWeekStart(startDate);
    const lastWeek = getUtcWeekStart(endDate);
    for (
      let cursor = firstWeek.getTime();
      cursor <= lastWeek.getTime();
      cursor += 7 * MS_PER_DAY
    ) {
      buckets.push(new Date(cursor).toISOString());
    }
  }

  return {
    range,
    granularity,
    startDate,
    endDate,
    queryEndDate,
    buckets,
  };
}

/**
 * Merges aggregated metric rows into contiguous zero-filled buckets and totals.
 */
export function mergeAnalyticsSeries(
  buckets,
  { viewRows = [], subscriberRows = [], likeRows = [], commentRows = [] } = {}
) {
  const bucketMap = new Map(
    buckets.map((date) => [
      date,
      { date, views: 0, subscribers: 0, likes: 0, comments: 0 },
    ])
  );

  const applyRows = (rows, metricKey) => {
    for (const row of rows) {
      if (!row?._id) continue;
      const isoKey = getUtcDayStart(row._id).toISOString();
      const target = bucketMap.get(isoKey);
      if (!target) continue;
      const value = Number(row.count ?? 0);
      if (Number.isFinite(value) && value > 0) {
        target[metricKey] += Math.trunc(value);
      }
    }
  };

  applyRows(viewRows, "views");
  applyRows(subscriberRows, "subscribers");
  applyRows(likeRows, "likes");
  applyRows(commentRows, "comments");

  const series = Array.from(bucketMap.values());
  const totals = series.reduce(
    (acc, point) => {
      acc.views += point.views;
      acc.subscribers += point.subscribers;
      acc.likes += point.likes;
      acc.comments += point.comments;
      return acc;
    },
    { views: 0, subscribers: 0, likes: 0, comments: 0 }
  );

  return { series, totals };
}
