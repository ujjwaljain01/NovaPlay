import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
	ChatCircleIcon,
	FeatherIcon,
	HeartIcon,
	PencilSimpleIcon,
	TrashIcon,
} from '@/components/icons';
import { DraftStatusBanner } from '@/components/common/DraftStatusBanner';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { TWEET_MAX_LENGTH } from '@/constants/tweet';
import { TweetComposer } from '@/features/tweets/components/TweetComposer';
import { useDeleteTweet } from '@/features/tweets/hooks/useDeleteTweet';
import { useUpdateTweet } from '@/features/tweets/hooks/useUpdateTweet';
import { useUserTweets } from '@/features/tweets/hooks/useUserTweets';
import type { Tweet } from '@/features/tweets/types/tweet.types';
import { usePersistedDraft } from '@/hooks/usePersistedDraft';
import { formatUploadTime } from '@/lib/format-upload-time';
import { StudioTweetsSkeleton } from './StudioSkeletons';

interface StudioTweetsManagerProps {
	userId: string;
}

export function StudioTweetsManager({ userId }: StudioTweetsManagerProps) {
	const {
		data: tweets = [],
		isLoading,
		isError,
		isFetching,
		refetch,
	} = useUserTweets(userId, true);
	const updateTweetMutation = useUpdateTweet();
	const deleteTweetMutation = useDeleteTweet();

	const [editingTweetId, setEditingTweetId] = useState<string | null>(null);
	const [editContent, setEditContent] = useState('');
	const [deletingTweet, setDeletingTweet] = useState<Tweet | null>(null);

	const editingTweetOriginal = useMemo(
		() => tweets.find((t) => t._id === editingTweetId)?.content ?? '',
		[tweets, editingTweetId],
	);
	const editInitialData = useMemo(
		() => ({ content: editingTweetOriginal }),
		[editingTweetOriginal],
	);

	const tweetEditDraft = usePersistedDraft<{ content: string }>({
		flow: 'tweet-edit',
		entityId: editingTweetId ?? 'none',
		userId,
		enabled: Boolean(editingTweetId),
		initialData: editInitialData,
		isEmpty: (d) => !d.content.trim(),
		isEqual: (a, b) => a.content.trim() === b.content.trim(),
		onDiscard: () => setEditContent(editingTweetOriginal),
	});

	const [hydratedEditId, setHydratedEditId] = useState<string | null>(null);
	if (editingTweetId !== hydratedEditId) {
		setHydratedEditId(editingTweetId);
		if (editingTweetId && tweetEditDraft.restoredDraft?.content) {
			setEditContent(tweetEditDraft.restoredDraft.content);
		}
	}

	const startEdit = (tweet: Tweet) => {
		setEditingTweetId(tweet._id);
		setEditContent(tweet.content);
	};

	const cancelEdit = () => {
		tweetEditDraft.clearDraft();
		setEditingTweetId(null);
		setEditContent('');
	};

	const saveEdit = (tweetId: string) => {
		const trimmed = editContent.trim();
		if (!trimmed) return;

		updateTweetMutation.mutate(
			{ tweetId, content: trimmed },
			{
				onSuccess: () => {
					tweetEditDraft.clearDraft();
					setEditingTweetId(null);
					setEditContent('');
				},
			},
		);
	};

	return (
		<div className="space-y-6">
			<TweetComposer
				draftScope="studio"
				placeholder="Share an update with your subscribers..."
			/>

			<LoadingTransition
				isLoading={isLoading}
				size="md"
				placement="section"
				ariaLabel="Loading your tweets"
				loader={<StudioTweetsSkeleton />}
			>
				{isError ? (
				<QueryErrorState
					icon={<FeatherIcon size={24} aria-hidden="true" />}
					title="Unable to load your tweets"
					description="Please check your connection and try again."
					compact
					isRetrying={isFetching}
					onRetry={() => void refetch()}
				/>
			) : tweets.length === 0 ? (
				<EmptyState
					icon={<FeatherIcon size={40} />}
					title="No tweets posted yet"
					description="Publish your first tweet above to engage your community."
				/>
			) : (
				<div className="space-y-3">
					{tweets.map((tweet) => {
						const isEditing = editingTweetId === tweet._id;

						return (
							<article
								key={tweet._id}
								className="rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-4"
							>
								{isEditing ? (
									<div className="space-y-3">
										<DraftStatusBanner
											visible={tweetEditDraft.isRestored}
											onDiscard={tweetEditDraft.discardDraft}
											disabled={updateTweetMutation.isPending}
										/>
										<Textarea
											value={editContent}
											onChange={(e) => {
												const next = e.target.value;
												setEditContent(next);
												tweetEditDraft.saveDraft({ content: next });
											}}
											rows={3}
											maxLength={TWEET_MAX_LENGTH}
										/>
										<div className="flex items-center justify-between">
											<span className="text-xs text-[var(--muted-foreground)]">
												{TWEET_MAX_LENGTH - editContent.length} characters left
											</span>
											<div className="flex items-center gap-2">
												<Button
													type="button"
													variant="outline"
													size="sm"
													onClick={cancelEdit}
													disabled={updateTweetMutation.isPending}
												>
													Cancel
												</Button>
												<Button
													type="button"
													size="sm"
													onClick={() => saveEdit(tweet._id)}
													disabled={
														!editContent.trim() || updateTweetMutation.isPending
													}
												>
													{updateTweetMutation.isPending ? 'Saving...' : 'Save'}
												</Button>
											</div>
										</div>
									</div>
								) : (
									<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
										<div className="min-w-0 flex-1 space-y-2">
											<Link
												to={`/tweets/${tweet._id}`}
												className="block whitespace-pre-wrap text-[15px] leading-relaxed text-[var(--foreground)]"
											>
												{tweet.content}
											</Link>
											<div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)]">
									<span className="metadata-text tabular-numerics">{formatUploadTime(tweet.createdAt)}</span>
												<span className="inline-flex items-center gap-1">
													<HeartIcon size={14} />
									<span className="tabular-numerics">{tweet.likesCount ?? 0}</span>
												</span>
												<span className="inline-flex items-center gap-1">
													<ChatCircleIcon size={14} />
													{tweet.commentsCount ?? 0}
												</span>
											</div>
										</div>

										<div className="flex shrink-0 items-center gap-1.5">
											<Button
												type="button"
												variant="outline"
												size="sm"
												onClick={() => startEdit(tweet)}
												className="gap-1.5"
											>
												<PencilSimpleIcon size={14} />
												<span>Edit</span>
											</Button>
											<Button
												type="button"
												variant="ghost"
												size="sm"
												onClick={() => setDeletingTweet(tweet)}
												className="gap-1.5 text-[var(--destructive)] hover:bg-[var(--destructive)]/10 hover:text-[var(--destructive)]"
											>
												<TrashIcon size={14} />
												<span>Delete</span>
											</Button>
										</div>
									</div>
								)}
							</article>
						);
					})}
				</div>
			)}
			</LoadingTransition>

			<Dialog
				open={!!deletingTweet}
				onOpenChange={(open) => {
					if (!open) setDeletingTweet(null);
				}}
			>
				<DialogContent className="border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Delete tweet</DialogTitle>
						<DialogDescription>
							Are you sure you want to delete this tweet? This action cannot be
							undone.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setDeletingTweet(null)}
							disabled={deleteTweetMutation.isPending}
						>
							Cancel
						</Button>
						<Button
							type="button"
							variant="destructive"
							disabled={deleteTweetMutation.isPending}
							onClick={() => {
								if (!deletingTweet) return;
								deleteTweetMutation.mutate(deletingTweet._id, {
									onSuccess: () => setDeletingTweet(null),
								});
							}}
						>
							{deleteTweetMutation.isPending ? 'Deleting...' : 'Delete'}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
