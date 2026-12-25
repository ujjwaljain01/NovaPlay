import { useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { format } from 'date-fns';
import { HashtagText } from '@/components/common/HashtagText';
import { Skeleton } from '@/components/ui/skeleton';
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
import { TweetActions } from './TweetActions';
import { TweetHeader } from './TweetHeader';

interface TweetDetailCardProps {
	tweet: Tweet;
	onCommentClick?: () => void;
	onCardClick?: () => void;
	hideCommentsAction?: boolean;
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

function formatFullTimestamp(value: string): string | null {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return null;
	return format(date, 'h:mm a · MMM d, yyyy');
}

export function TweetDetailCard({
	tweet,
	onCommentClick,
	onCardClick,
	hideCommentsAction = false,
}: TweetDetailCardProps) {
	const cardRef = useRef<HTMLElement>(null);
	const reaction = useTweetReaction(tweet);
	const startExpand = useCardExpandStore((s) => s.startExpand);
	const isExpandingSource = useCardExpandStore(
		(s) =>
			Boolean(onCardClick) &&
			s.active?.kind === 'tweet' &&
			s.active.id === tweet._id &&
			s.active.phase !== 'settling',
	);
	const fullTimestamp = formatFullTimestamp(tweet.createdAt);
	const likesCount = reaction.likesCount;
	const commentsCount = tweet.commentsCount ?? 0;
	const authorName = tweet.owner?.fullName || tweet.owner?.username || 'user';
	const username = tweet.owner?.username || 'user';
	const initials = authorName
		.split(' ')
		.map((part) => part[0])
		.join('')
		.slice(0, 2)
		.toUpperCase();

	const triggerCardNavigation = () => {
		if (!onCardClick) return;
		const el = cardRef.current;
		if (el && !prefersReducedMotion()) {
			startExpand({
				kind: 'tweet',
				id: tweet._id,
				targetPath: `/tweets/${tweet._id}`,
				sourceRect: measureElementRect(el, 4),
				tweet: {
					fullName: authorName,
					username,
					avatarUrl: getAvatarSrc(tweet.owner?.avatar),
					initials,
					content: tweet.content,
					createdAt: tweet.createdAt,
					likesCount,
					commentsCount,
					isLiked: reaction.reaction === 'like',
				},
			});
		}
		onCardClick();
	};

	const handleCardClick = (event: MouseEvent<HTMLElement>) => {
		if (!onCardClick || isInteractiveChild(event.target)) return;
		if (!isPlainPrimaryNavigationEvent(event)) return;
		triggerCardNavigation();
	};

	const handleCardKeyDown = (event: KeyboardEvent<HTMLElement>) => {
		if (!onCardClick || isInteractiveChild(event.target)) return;
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			triggerCardNavigation();
		}
	};

	return (
		<article
			ref={cardRef}
			role={onCardClick ? 'link' : undefined}
			tabIndex={onCardClick ? 0 : undefined}
			aria-label={onCardClick ? `View tweet by ${authorName}` : undefined}
			onClick={onCardClick ? handleCardClick : undefined}
			onKeyDown={onCardClick ? handleCardKeyDown : undefined}
			className={cn(
				'rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-6 shadow-none transition-[background-color,border-color,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]',
				onCardClick &&
					'cursor-pointer hover:border-[color-mix(in_srgb,var(--border),var(--foreground)_22%)] hover:bg-[var(--video-card-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
				isExpandingSource && 'pointer-events-none opacity-0',
			)}
		>
			<TweetHeader
				owner={tweet.owner}
				createdAt={tweet.createdAt}
				tweetId={tweet._id}
				shareText={tweet.content}
			/>

			<p className="ml-12 mt-2 whitespace-pre-line break-words text-[15px] leading-relaxed text-[var(--foreground)]">
				<HashtagText text={tweet.content} />
			</p>

			<div className="metadata-text tabular-numerics ml-12 mt-5 flex flex-wrap items-center gap-x-4 gap-y-1">
				{fullTimestamp ? <span className="timestamp-text">{fullTimestamp}</span> : null}
				<span>
					<strong className="tabular-numerics font-semibold text-[var(--foreground)]">
						{likesCount}
					</strong>{' '}
					{likesCount === 1 ? 'Like' : 'Likes'}
				</span>
				<span>
					<strong className="tabular-numerics font-semibold text-[var(--foreground)]">
						{commentsCount}
					</strong>{' '}
					{commentsCount === 1 ? 'Comment' : 'Comments'}
				</span>
			</div>

			<TweetActions
				tweet={tweet}
				reaction={reaction}
				onCommentClick={onCommentClick}
				hideCommentsAction={hideCommentsAction}
			/>
		</article>
	);
}

export function TweetDetailCardSkeleton() {
	return (
		<div className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-6 shadow-none">
			<div className="mb-4 flex items-center justify-between">
				<div className="flex items-center gap-3">
					<Skeleton className="h-9 w-9 rounded-full" />
					<div className="space-y-1.5">
						<Skeleton className="h-4 w-32 rounded" />
						<Skeleton className="h-3 w-20 rounded" />
					</div>
				</div>
				<Skeleton className="h-3 w-14 rounded" />
			</div>

			<div className="ml-12 space-y-2.5">
				<Skeleton className="h-4 w-full rounded" />
				<Skeleton className="h-4 w-11/12 rounded" />
				<Skeleton className="h-4 w-4/5 rounded" />
			</div>

			<div className="ml-12 mt-5 flex items-center gap-4">
				<Skeleton className="h-3 w-28 rounded" />
				<Skeleton className="h-3 w-14 rounded" />
				<Skeleton className="h-3 w-16 rounded" />
			</div>

			<div className="ml-12 mt-4 flex items-center justify-between border-t border-[var(--border)]/50 pt-3">
				<Skeleton className="h-7 w-14 rounded-[3px]" />
				<Skeleton className="h-7 w-14 rounded-[3px]" />
				<Skeleton className="h-7 w-10 rounded-[3px]" />
			</div>
		</div>
	);
}
