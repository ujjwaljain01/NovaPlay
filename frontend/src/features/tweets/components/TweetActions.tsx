import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
	ChatCircleIcon,
	HeartIcon,
	ShareNetworkIcon,
	CheckIcon,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import type { Tweet } from '../types/tweet.types';
import { useToggleTweetLike } from '../hooks/useToggleTweetLike';
import { useAuthStore } from '@/features/auth/auth.store';
import { toast } from 'sonner';

interface Props {
	tweet: Tweet;
	onCommentClick?: () => void;
}

export function TweetActions({ tweet, onCommentClick }: Props) {
	const navigate = useNavigate();
	const { isAuthenticated } = useAuthStore();
	const toggleLikeMutation = useToggleTweetLike();

	const [isLiked, setIsLiked] = useState(tweet.isLiked ?? false);
	const [likesCount, setLikesCount] = useState(tweet.likesCount ?? 0);
	const [copied, setCopied] = useState(false);
	const [prevSyncKey, setPrevSyncKey] = useState(
		`${tweet._id}:${tweet.isLiked ?? false}:${tweet.likesCount ?? 0}`,
	);

	const syncKey = `${tweet._id}:${tweet.isLiked ?? false}:${tweet.likesCount ?? 0}`;
	if (syncKey !== prevSyncKey) {
		setPrevSyncKey(syncKey);
		setIsLiked(tweet.isLiked ?? false);
		setLikesCount(tweet.likesCount ?? 0);
	}

	const handleLike = (e: React.MouseEvent) => {
		e.stopPropagation();
		if (!isAuthenticated) {
			toast.info('Sign in to like this tweet');
			return;
		}

		// Capture previous values before optimistic update
		const previousLiked = isLiked;
		const previousCount = likesCount;
		const nextLiked = !previousLiked;

		setIsLiked(nextLiked);
		setLikesCount(nextLiked ? previousCount + 1 : Math.max(0, previousCount - 1));

		toggleLikeMutation.mutate(tweet._id, {
			onError: () => {
				// Revert to captured previous state on failure
				setIsLiked(previousLiked);
				setLikesCount(previousCount);
				toast.error('Failed to update like');
			},
		});
	};

	const handleShare = (e: React.MouseEvent) => {
		e.stopPropagation();
		navigator.clipboard.writeText(`${window.location.origin}/tweets/${tweet._id}`);
		setCopied(true);
		toast.success('Link copied to clipboard');
		setTimeout(() => setCopied(false), 2000);
	};

	const handleComment = (e: React.MouseEvent) => {
		e.stopPropagation();
		if (onCommentClick) {
			onCommentClick();
			return;
		}
		navigate(`/tweets/${tweet._id}#comments`);
	};

	return (
		<div className="ml-12 mt-4 flex items-center justify-between border-t border-border/40 pt-3">
			<Button
				type="button"
				variant="ghost"
				size="sm"
				onClick={handleLike}
				className={`gap-1.5 rounded-[3px] px-2.5 text-xs transition-colors hover:bg-rose-500/10 hover:text-rose-500 ${
					isLiked ? 'text-rose-500 font-semibold' : 'text-muted-foreground'
				}`}
			>
				<HeartIcon
					size={18}
					weight={isLiked ? 'fill' : 'regular'}
					className={isLiked ? 'text-foreground' : ''}
				/>
				<span className="tabular-numerics">{likesCount}</span>
			</Button>

			<Button
				type="button"
				variant="ghost"
				size="sm"
				onClick={handleComment}
				className="gap-1.5 rounded-[3px] px-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
			>
				<ChatCircleIcon size={18} />
				<span className="tabular-numerics">{tweet.commentsCount ?? 0}</span>
			</Button>

			<Button
				type="button"
				variant="ghost"
				size="sm"
				onClick={handleShare}
				className="rounded-[3px] px-2.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
			>
				{copied ? <CheckIcon size={14} className="text-[var(--success)]" /> : <ShareNetworkIcon size={18} />}
			</Button>
		</div>
	);
}
