import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuthStore } from '@/features/auth/auth.store';
import type { Tweet } from '../types/tweet.types';
import { useToggleTweetLike } from './useToggleTweetLike';

export type TweetReaction = 'like' | 'dislike' | 'neutral';

export interface TweetReactionState {
	reaction: TweetReaction;
	likesCount: number;
	selectReaction: (selectedReaction: 'like' | 'dislike') => void;
}

const DEBOUNCE_MS = 300;

function countForReaction(
	confirmedCount: number,
	confirmedLiked: boolean,
	reaction: TweetReaction,
): number {
	return Math.max(
		0,
		confirmedCount + Number(reaction === 'like') - Number(confirmedLiked),
	);
}

export function useTweetReaction(tweet: Tweet) {
	const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
	const toggleLikeMutation = useToggleTweetLike();
	const initialLiked = Boolean(tweet.isLiked);
	const initialCount = Math.max(0, tweet.likesCount ?? 0);
	const [reaction, setReaction] = useState<TweetReaction>(
		initialLiked ? 'like' : 'neutral',
	);
	const [likesCount, setLikesCount] = useState(initialCount);
	const reactionRef = useRef<TweetReaction>(initialLiked ? 'like' : 'neutral');
	const confirmedLikedRef = useRef(initialLiked);
	const confirmedCountRef = useRef(initialCount);
	const tweetIdRef = useRef(tweet._id);
	const generationRef = useRef(0);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const inFlightRef = useRef(false);
	const flushOnSettleRef = useRef(false);
	const serverSnapshotRef = useRef({
		tweetId: tweet._id,
		isLiked: initialLiked,
		likesCount: initialCount,
	});

	const updateReaction = (nextReaction: TweetReaction) => {
		reactionRef.current = nextReaction;
		setReaction(nextReaction);
	};

	const clearTimer = () => {
		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
			timerRef.current = null;
		}
	};

	const persistSettledReaction = async () => {
		timerRef.current = null;
		if (inFlightRef.current) {
			flushOnSettleRef.current = true;
			return;
		}

		const desiredLiked = reactionRef.current === 'like';
		const confirmedLiked = confirmedLikedRef.current;
		if (desiredLiked === confirmedLiked) return;

		const requestTweetId = tweetIdRef.current;
		const requestGeneration = generationRef.current;
		const previousConfirmedCount = confirmedCountRef.current;
		inFlightRef.current = true;

		try {
			await toggleLikeMutation.mutateAsync(requestTweetId);
			if (generationRef.current !== requestGeneration) return;

			const nextConfirmedCount = Math.max(
				0,
				previousConfirmedCount + Number(desiredLiked) - Number(confirmedLiked),
			);
			confirmedLikedRef.current = desiredLiked;
			confirmedCountRef.current = nextConfirmedCount;
			setLikesCount(
				countForReaction(
					nextConfirmedCount,
					desiredLiked,
					reactionRef.current,
				),
			);
		} catch {
			if (generationRef.current !== requestGeneration) return;

			clearTimer();
			flushOnSettleRef.current = false;
			updateReaction(confirmedLiked ? 'like' : 'neutral');
			setLikesCount(confirmedCountRef.current);
			toast.error('Failed to update tweet reaction');
		} finally {
			if (generationRef.current === requestGeneration) {
				inFlightRef.current = false;
				if (flushOnSettleRef.current) {
					flushOnSettleRef.current = false;
					if (
						(reactionRef.current === 'like') !== confirmedLikedRef.current
					) {
						void persistSettledReaction();
					}
				}
			}
		}
	};

	useEffect(() => {
		const nextSnapshot = {
			tweetId: tweet._id,
			isLiked: Boolean(tweet.isLiked),
			likesCount: Math.max(0, tweet.likesCount ?? 0),
		};
		const previousSnapshot = serverSnapshotRef.current;
		const identityChanged = previousSnapshot.tweetId !== nextSnapshot.tweetId;
		const snapshotChanged =
			previousSnapshot.isLiked !== nextSnapshot.isLiked ||
			previousSnapshot.likesCount !== nextSnapshot.likesCount;

		if (!identityChanged && !snapshotChanged) return;
		serverSnapshotRef.current = nextSnapshot;

		if (identityChanged) {
			clearTimer();
			generationRef.current += 1;
			inFlightRef.current = false;
			flushOnSettleRef.current = false;
			tweetIdRef.current = nextSnapshot.tweetId;
		}

		if (identityChanged || (!timerRef.current && !inFlightRef.current)) {
			confirmedLikedRef.current = nextSnapshot.isLiked;
			confirmedCountRef.current = nextSnapshot.likesCount;
			updateReaction(nextSnapshot.isLiked ? 'like' : 'neutral');
			setLikesCount(nextSnapshot.likesCount);
		}
	}, [tweet._id, tweet.isLiked, tweet.likesCount]);

	useEffect(
		() => () => {
			if (timerRef.current !== null) clearTimeout(timerRef.current);
		},
		[],
	);

	const selectReaction = (selectedReaction: 'like' | 'dislike') => {
		if (!isAuthenticated) {
			toast.info('Sign in to react to this tweet');
			return;
		}

		const nextReaction =
			reactionRef.current === selectedReaction ? 'neutral' : selectedReaction;
		updateReaction(nextReaction);
		setLikesCount(
			countForReaction(
				confirmedCountRef.current,
				confirmedLikedRef.current,
				nextReaction,
			),
		);

		clearTimer();
		flushOnSettleRef.current = false;
		timerRef.current = setTimeout(() => {
			void persistSettledReaction();
		}, DEBOUNCE_MS);
	};

	return { reaction, likesCount, selectReaction } satisfies TweetReactionState;
}
