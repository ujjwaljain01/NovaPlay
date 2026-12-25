import { useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRoutePrefetch } from '@/hooks/useRoutePrefetch';
import { getAvatarSrc } from '@/lib/media-fallback';
import { cn } from '@/lib/utils';
import {
	isPlainPrimaryNavigationEvent,
	measureElementRect,
	prefersReducedMotion,
	useCardExpandStore,
} from '@/store/card-expand.store';
import type { Tweet } from '../types/tweet.types';
import { useTweetReaction } from '../hooks/useTweetReaction';
import { TweetHeader } from './TweetHeader';
import { TweetContent } from './TweetContent';
import { TweetActions } from './TweetActions';

interface TweetCardProps {
	tweet: Tweet;
}

function isInteractiveChild(target: EventTarget | null): boolean {
	return (
		target instanceof Element &&
		Boolean(
			target.closest(
				'a, button, input, textarea, select, [role="button"], [data-no-card-nav]',
			),
		)
	);
}

export function TweetCard({ tweet }: TweetCardProps) {
	const navigate = useNavigate();
	const cardRef = useRef<HTMLElement>(null);
	const reaction = useTweetReaction(tweet);
	const startExpand = useCardExpandStore((s) => s.startExpand);
	const isExpandingSource = useCardExpandStore(
		(s) =>
			s.active?.kind === 'tweet' &&
			s.active.id === tweet._id &&
			s.active.phase !== 'settling',
	);
	const tweetPath = `/tweets/${tweet._id}`;
	const prefetchHandlers = useRoutePrefetch(tweetPath);

	const authorName = tweet.owner?.fullName || tweet.owner?.username || 'user';
	const username = tweet.owner?.username || 'user';
	const initials = authorName
		.split(' ')
		.map((part) => part[0])
		.join('')
		.slice(0, 2)
		.toUpperCase();

	const launchExpandAndNavigate = () => {
		const el = cardRef.current;
		if (el && !prefersReducedMotion()) {
			startExpand({
				kind: 'tweet',
				id: tweet._id,
				targetPath: tweetPath,
				sourceRect: measureElementRect(el, 4),
				tweet: {
					fullName: authorName,
					username,
					avatarUrl: getAvatarSrc(tweet.owner?.avatar),
					initials,
					content: tweet.content,
					createdAt: tweet.createdAt,
					likesCount: reaction.likesCount,
					commentsCount: tweet.commentsCount ?? 0,
					isLiked: reaction.reaction === 'like',
				},
			});
		}
		navigate(tweetPath);
	};

	const handleClick = (e: MouseEvent<HTMLElement>) => {
		if (isInteractiveChild(e.target)) return;
		if (!isPlainPrimaryNavigationEvent(e)) return;
		launchExpandAndNavigate();
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
		if (isInteractiveChild(e.target)) return;
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			launchExpandAndNavigate();
		}
	};

	return (
		<article
			ref={cardRef}
			role="link"
			tabIndex={0}
			aria-label={`View tweet by ${authorName}`}
			onClick={handleClick}
			onKeyDown={handleKeyDown}
			{...prefetchHandlers}
			className={cn(
				'group flex min-w-0 cursor-pointer flex-col justify-between rounded-[4px] border border-border/70 bg-card p-5 shadow-none transition-[background-color,border-color,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-[color-mix(in_srgb,var(--border),var(--foreground)_22%)] hover:bg-[var(--video-card-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
				isExpandingSource && 'pointer-events-none opacity-0',
			)}
		>
			<div>
				<TweetHeader
					owner={tweet.owner}
					createdAt={tweet.createdAt}
					tweetId={tweet._id}
					shareText={tweet.content}
				/>
				<TweetContent content={tweet.content} />
			</div>

			<TweetActions tweet={tweet} reaction={reaction} />
		</article>
	);
}
