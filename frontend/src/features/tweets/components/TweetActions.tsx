import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
	ChatCircleIcon,
	ShareNetworkIcon,
	CheckIcon,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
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
			<TweetReactionControl {...reaction} />

			{!hideCommentsAction ? (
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
			) : null}

			<Button
				type="button"
				variant="ghost"
				size="sm"
				onClick={handleShare}
				className="rounded-[3px] px-2.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
			>
				{copied ? (
					<CheckIcon
						data-copy-feedback
						size={14}
						className="text-[var(--success)]"
					/>
				) : (
					<ShareNetworkIcon size={18} />
				)}
			</Button>
		</div>
	);
}
