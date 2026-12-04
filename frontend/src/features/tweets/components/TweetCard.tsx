import type { KeyboardEvent, MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { useRoutePrefetch } from '@/hooks/useRoutePrefetch';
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
		target instanceof HTMLElement &&
		Boolean(
			target.closest(
				'a, button, input, textarea, select, [role="button"], [data-no-card-nav]',
			),
		)
	);
}

export function TweetCard({ tweet }: TweetCardProps) {
	const navigate = useNavigate();
	const shouldReduceMotion = useReducedMotion();
	const reaction = useTweetReaction(tweet);
	const tweetPath = `/tweets/${tweet._id}`;
	const prefetchHandlers = useRoutePrefetch(tweetPath);

	const handleClick = (e: MouseEvent<HTMLElement>) => {
		if (isInteractiveChild(e.target)) return;
		navigate(tweetPath);
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
		if (isInteractiveChild(e.target)) return;
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			navigate(tweetPath);
		}
	};

	const authorName = tweet.owner?.fullName || tweet.owner?.username || 'user';

	return (
		<motion.article
			role="link"
			tabIndex={0}
			aria-label={`View tweet by ${authorName}`}
			onClick={handleClick}
			onKeyDown={handleKeyDown}
			{...prefetchHandlers}
			whileHover={
				shouldReduceMotion
					? undefined
					: {
							backgroundColor: 'var(--video-card-hover)',
							borderColor: 'color-mix(in srgb, var(--border), var(--foreground) 18%)',
						}
			}
			transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
			className="
				group
				flex
				min-w-0
				cursor-pointer
				flex-col
				justify-between
				rounded-[4px]
				border
				border-border/60
				bg-card/70
				p-5
				shadow-none
				transition-colors
				duration-200
				hover:border-border
				hover:bg-card
				focus-visible:outline-none
				focus-visible:ring-2
				focus-visible:ring-ring
			"
		>
			<div>
				<TweetHeader owner={tweet.owner} createdAt={tweet.createdAt} />
				<TweetContent content={tweet.content} />
			</div>

			<TweetActions tweet={tweet} reaction={reaction} />
		</motion.article>
	);
}
