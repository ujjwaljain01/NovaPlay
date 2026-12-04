import { ArrowClockwiseIcon, ChatCircleDotsIcon } from '@/components/icons';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/features/auth/auth.store';
import { useComments } from '../hooks/useComments';
import { useDeleteComment } from '../hooks/useDeleteComment';
import { CommentInput } from './CommentInput';
import { CommentItem } from './CommentItem';
import { CommentListSkeleton } from './CommentListSkeleton';

interface CommentSectionProps {
	targetId: string;
	enableReplies?: boolean;
	totalCommentsCount?: number;
}

export function CommentSection({
	targetId,
	enableReplies = true,
	totalCommentsCount,
}: CommentSectionProps) {
	const { isAuthenticated } = useAuthStore();
	const { data, isLoading, isError, isFetching, refetch } = useComments(targetId, isAuthenticated);
	const deleteCommentMutation = useDeleteComment(targetId);

	const comments = data?.comments ?? [];
	const displayCount = totalCommentsCount ?? comments.length;

	return (
		<section className="space-y-5">
			{/* Header */}
			<div className="flex items-center gap-2.5">
				<h3 className="section-title text-foreground">
					{!isAuthenticated || isLoading
						? 'Comments'
						: `${displayCount} Comment${displayCount !== 1 ? 's' : ''}`}
				</h3>
			</div>

			{/* Composer */}
			<CommentInput targetId={targetId} />

			{/* Comments List */}
			{!isAuthenticated ? (
				<div className="flex flex-col items-center justify-center rounded-[3px] border border-dashed border-border/60 py-10 text-center">
					<ChatCircleDotsIcon size={40} className="mb-2.5 text-muted-foreground/50" />
					<p className="text-sm font-medium text-muted-foreground">
						Sign in to view and join the comments
					</p>
				</div>
			) : (
				<LoadingTransition
					isLoading={isLoading}
					size="md"
					placement="section"
					ariaLabel="Loading comments"
					loader={<CommentListSkeleton count={3} />}
				>
					{isError ? (
						<div role="alert" className="flex flex-col items-center justify-center rounded-[4px] border border-border bg-card px-6 py-10 text-center">
							<ChatCircleDotsIcon size={40} className="mb-2.5 text-muted-foreground/50" />
							<p className="text-sm font-medium text-muted-foreground">
								Comments could not load.
							</p>
							<p className="mt-1 text-xs text-muted-foreground">
								Your draft stays in place while you retry.
							</p>
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={isFetching}
								aria-busy={isFetching}
								onClick={() => void refetch()}
								className="mt-4 gap-2 rounded-[3px]"
							>
								<ArrowClockwiseIcon size={14} className={isFetching ? 'animate-spin motion-reduce:animate-none' : undefined} />
								{isFetching ? 'Retrying...' : 'Retry comments'}
							</Button>
						</div>
					) : comments.length > 0 ? (
						<div className="divide-y divide-border/40">
							{comments.map((comment) => (
								<CommentItem
									key={comment._id}
									comment={comment}
									targetId={targetId}
									enableReplies={enableReplies}
									onDelete={(id, parentCommentId, repliesCount) =>
										deleteCommentMutation.mutate({
											commentId: id,
											parentCommentId,
											repliesCount,
										})
									}
								/>
							))}
						</div>
					) : (
						<div className="flex flex-col items-center justify-center rounded-[3px] border border-dashed border-border/60 py-12 text-center">
							<ChatCircleDotsIcon size={40} className="mb-3 text-muted-foreground/50" />
							<p className="text-sm font-medium text-muted-foreground">No comments yet</p>
							<p className="mt-1 text-xs text-muted-foreground/70">Be the first to share your thoughts!</p>
						</div>
					)}
				</LoadingTransition>
			)}
		</section>
	);
}
