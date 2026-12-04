import { ROUTES } from '../routes/route-paths.ts';

export const HOME_SECTIONS = {
	RECOMMENDED: 'Recommended',
	TRENDING: 'Trending',
	LATEST: 'Latest Videos',
	LATEST_TWEETS: 'Latest Tweets',
	DEVELOPER_UPDATES: 'Developer Updates',
} as const;

export const HOME_SECTION_ROUTES = {
	RECOMMENDED: ROUTES.VIDEOS,
	LATEST_TWEETS: ROUTES.TWEETS,
	TRENDING: ROUTES.EXPLORE.replace(':category', 'trending'),
	COMMUNITY_UPDATES: ROUTES.TWEETS,
	LATEST: ROUTES.VIDEOS,
} as const;
