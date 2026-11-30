import type { MouseEvent } from 'react';
import { HeartIcon, ThumbsDownIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import type { TweetReactionState } from '../hooks/useTweetReaction';

type TweetReactionControlProps = Pick<
	TweetReactionState,
	'reaction' | 'likesCount' | 'selectReaction'
>;

export function TweetReactionControl({
	reaction,
	likesCount,
	selectReaction,
}: TweetReactionControlProps) {
	const handleSelect =
		(selectedReaction: 'like' | 'dislike') => (event: MouseEvent<HTMLButtonElement>) => {
			event.stopPropagation();
			selectReaction(selectedReaction);
		};

	return (
		<div className="flex items-center gap-1">
			<Button
				type="button"
				variant="ghost"
				size="sm"
				aria-label={`Like tweet, ${likesCount} ${likesCount === 1 ? 'like' : 'likes'}`}
				aria-pressed={reaction === 'like'}
				onClick={handleSelect('like')}
				className={`gap-1.5 rounded-[3px] px-2.5 text-xs transition-colors hover:bg-[var(--destructive)]/10 hover:text-[var(--destructive)] ${
					reaction === 'like'
						? 'font-semibold text-[var(--destructive)]'
						: 'text-muted-foreground'
				}`}
			>
				<HeartIcon size={18} weight={reaction === 'like' ? 'fill' : 'regular'} />
				<span className="tabular-numerics">{likesCount}</span>
			</Button>

			<Button
				type="button"
				variant="ghost"
				size="sm"
				aria-label="Dislike tweet"
				aria-pressed={reaction === 'dislike'}
				onClick={handleSelect('dislike')}
				className={`rounded-[3px] px-2.5 text-xs transition-colors hover:bg-muted/40 hover:text-foreground ${
					reaction === 'dislike'
						? 'font-semibold text-foreground'
						: 'text-muted-foreground'
				}`}
			>
				<ThumbsDownIcon size={18} weight={reaction === 'dislike' ? 'fill' : 'regular'} />
			</Button>
		</div>
	);
}
