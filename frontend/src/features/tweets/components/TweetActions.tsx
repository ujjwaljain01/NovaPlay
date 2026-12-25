import { useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
	ChatCircleIcon,
	ShareNetworkIcon,
	CheckIcon,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { copyToClipboard } from '@/lib/share';
import type { Tweet } from '../types/tweet.types';
import type { TweetReactionState } from '../hooks/useTweetReaction';
import { TweetReactionControl } from './TweetReactionControl';
import { toast } from 'sonner';

interface Props {
	tweet: Tweet;
	reaction: TweetReactionState;
	onCommentClick?: () => void;
	hideCommentsAction?: boolean;
}

export function TweetActions({
	tweet,
	reaction,
	onCommentClick,
	hideCommentsAction = false,
}: Props) {
	const navigate = useNavigate();
	const [copied, setCopied] = useState(false);
	const commentsCount = tweet.commentsCount ?? 0;

	const handleShare = async (e: MouseEvent) => {
		e.stopPropagation();
		const targetUrl = `${window.location.origin}/tweets/${tweet._id}`;
		const result = await copyToClipboard(targetUrl);
		if (result.status === 'copied') {
			setCopied(true);
			toast.success('Link copied to clipboard');
			setTimeout(() => setCopied(false), 2000);
			return;
		}
		toast.error('Unable to copy link. Please copy the URL from your browser address bar.');
	};

	const handleComment = (e: MouseEvent) => {
		e.stopPropagation();
		if (onCommentClick) {
			onCommentClick();
			return;
		}
		navigate(`/tweets/${tweet._id}#comments`);
	};

	return (
		<div className="ml-12 mt-4 flex items-center justify-between border-t border-border/55 pt-2.5">
			<TweetReactionControl {...reaction} />

			{!hideCommentsAction ? (
				<Button
					type="button"
					variant="ghost"
					size="sm"
					onClick={handleComment}
					aria-label={`View comments, ${commentsCount} ${commentsCount === 1 ? 'comment' : 'comments'}`}
					className="h-8 gap-1.5 rounded-[3px] px-2.5 text-xs text-muted-foreground transition-colors hover:bg-[var(--accent)] hover:text-foreground [@media(pointer:coarse)]:min-h-10"
				>
					<ChatCircleIcon size={18} aria-hidden="true" />
					<span className="tabular-numerics">{commentsCount}</span>
				</Button>
			) : null}

			<Button
				type="button"
				variant="ghost"
				size="sm"
				onClick={(e) => {
					void handleShare(e);
				}}
				aria-label={copied ? 'Tweet link copied' : 'Copy link to tweet'}
				className="h-8 rounded-[3px] px-2.5 text-xs text-muted-foreground transition-colors hover:bg-[var(--accent)] hover:text-foreground [@media(pointer:coarse)]:min-h-10"
			>
				{copied ? (
					<CheckIcon
						data-copy-feedback
						size={14}
						className="text-[var(--success)]"
						aria-hidden="true"
					/>
				) : (
					<ShareNetworkIcon size={18} aria-hidden="true" />
				)}
			</Button>
		</div>
	);
}
