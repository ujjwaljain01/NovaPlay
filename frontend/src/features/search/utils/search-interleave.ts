export interface InterleavedSearchLayout<TVideo, TTweet> {
	topVideos: TVideo[];
	tweets: TTweet[];
	remainingVideos: TVideo[];
}

export function buildInterleavedSearchLayout<TVideo, TTweet>(
	videos: TVideo[],
	tweets: TTweet[],
	maxTopVideos = 4,
	maxTweets = 3,
): InterleavedSearchLayout<TVideo, TTweet> {
	return {
		topVideos: videos.slice(0, maxTopVideos),
		tweets: tweets.slice(0, maxTweets),
		remainingVideos: videos.slice(maxTopVideos),
	};
}
