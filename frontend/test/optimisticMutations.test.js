import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	createOptimisticComment,
	isOptimisticCommentId,
	OPTIMISTIC_COMMENT_PREFIX,
	prependOptimisticComment,
	reconcileOptimisticComment,
	removeOptimisticComment,
} from '../src/features/comments/utils/comment-optimistic.ts';
import {
	addVideoToPlaylistDetailOptimistically,
	addVideoToPlaylistListOptimistically,
	buildFallbackWatchLaterStub,
} from '../src/features/playlist/utils/watch-later-optimistic.ts';

test('optimistic comment helpers create pending temp comment, prepend, reconcile, and remove cleanly', () => {
	const owner = {
		_id: 'user_1',
		username: 'alice',
		fullName: 'Alice',
		avatar: '',
	};

	const temp = createOptimisticComment({
		content: 'Great video!',
		owner,
		now: () => '2026-12-04T12:00:00.000Z',
		idSuffix: 'abc12',
	});

	assert.equal(temp._id.startsWith(OPTIMISTIC_COMMENT_PREFIX), true);
	assert.equal(isOptimisticCommentId(temp._id), true);
	assert.equal(temp.isPending, true);

	const initial = {
		comments: [
			{
				_id: 'c_1',
				content: 'Existing comment',
				createdAt: '2026-12-04T10:00:00.000Z',
				replyCount: 0,
				likeCount: 2,
				isLiked: false,
				owner,
			},
		],
		nextCursor: null,
		hasNextPage: false,
	};

	const withTemp = prependOptimisticComment(initial, temp);
	assert.equal(withTemp.comments.length, 2);
	assert.equal(withTemp.comments[0]._id, temp._id);

	const serverComment = {
		...temp,
		_id: 'c_server_99',
		isPending: undefined,
	};
	const reconciled = reconcileOptimisticComment(withTemp, temp._id, serverComment);
	assert.equal(reconciled.comments.length, 2);
	assert.equal(reconciled.comments[0]._id, 'c_server_99');
	assert.equal(reconciled.comments[0].isPending, false);
	assert.equal(isOptimisticCommentId(reconciled.comments[0]._id), false);

	const removed = removeOptimisticComment(withTemp, temp._id);
	assert.equal(removed.comments.length, 1);
	assert.equal(removed.comments[0]._id, 'c_1');
});

test('Watch Later optimistic helpers update detail and user playlist list without duplicating existing entries', () => {
	const stub = buildFallbackWatchLaterStub('vid_2', {
		title: 'Demo Video',
		thumbnail: 'https://cdn.example.com/thumb.jpg',
		duration: 95,
	});

	const detail = {
		_id: 'wl_1',
		name: 'Watch Later',
		description: 'Saved videos',
		visibility: 'private',
		isSystem: true,
		systemType: 'watch_later',
		videos: [
			{
				_id: 'vid_1',
				title: 'First',
				thumbnail: '',
				duration: 30,
			},
		],
	};

	const updatedDetail = addVideoToPlaylistDetailOptimistically(detail, stub);
	assert.equal(updatedDetail.videos.length, 2);
	assert.equal(updatedDetail.videos[1]._id, 'vid_2');

	const dedupedDetail = addVideoToPlaylistDetailOptimistically(updatedDetail, stub);
	assert.equal(dedupedDetail.videos.length, 2);

	const playlists = [
		{
			_id: 'pl_custom',
			name: 'Favorites',
			description: 'Custom',
			visibility: 'public',
			isSystem: false,
			systemType: null,
			totalVideos: 1,
			videos: ['vid_1'],
		},
		{
			_id: 'wl_1',
			name: 'Watch Later',
			description: 'Saved',
			visibility: 'private',
			isSystem: true,
			systemType: 'watch_later',
			totalVideos: 1,
			firstVideoThumbnail: null,
			videos: ['vid_1'],
		},
	];

	const updatedLists = addVideoToPlaylistListOptimistically(
		playlists,
		'vid_2',
		'wl_1',
		'https://cdn.example.com/thumb.jpg',
	);
	assert.deepEqual(updatedLists[0].videos, ['vid_1']);
	assert.deepEqual(updatedLists[1].videos, ['vid_1', 'vid_2']);
	assert.equal(updatedLists[1].totalVideos, 2);
	assert.equal(
		updatedLists[1].firstVideoThumbnail,
		'https://cdn.example.com/thumb.jpg',
	);
});

test('useAddComment, useSaveToWatchLater, and existing optimistic hooks include offline and duplicate guards', () => {
	const addCommentSrc = readFileSync(
		new URL('../src/features/comments/hooks/useAddComment.ts', import.meta.url),
		'utf8',
	);
	const saveWatchLaterSrc = readFileSync(
		new URL('../src/features/playlist/hooks/useSaveToWatchLater.ts', import.meta.url),
		'utf8',
	);
	const videoLikeSrc = readFileSync(
		new URL('../src/features/videos/hooks/useVideoLike.ts', import.meta.url),
		'utf8',
	);
	const toggleSubSrc = readFileSync(
		new URL('../src/features/subscriptions/hooks/useToggleSubscription.ts', import.meta.url),
		'utf8',
	);

	assert.match(addCommentSrc, /assertOnlineForMutation/);
	assert.match(addCommentSrc, /isSubmittingRef/);
	assert.match(addCommentSrc, /reconcileOptimisticComment/);

	assert.match(saveWatchLaterSrc, /assertOnlineForMutation/);
	assert.match(saveWatchLaterSrc, /inFlightVideoIdsRef/);
	assert.match(saveWatchLaterSrc, /status === 409/);

	assert.match(videoLikeSrc, /assertOnlineForMutation/);
	assert.match(toggleSubSrc, /assertOnlineForMutation/);
});
