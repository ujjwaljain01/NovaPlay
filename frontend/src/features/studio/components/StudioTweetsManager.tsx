import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
	ChatCircleIcon,
	FeatherIcon,
	HeartIcon,
	PencilSimpleIcon,
	TrashIcon,
} from '@/components/icons';
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal';
import { DraftStatusBanner } from '@/components/common/DraftStatusBanner';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { SaveButton } from '@/components/common/SaveButton';
import { SwipeActionRow } from '@/components/motion';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { TWEET_MAX_LENGTH } from '@/constants/tweet';
import { TweetComposer } from '@/features/tweets/components/TweetComposer';
import { useDeleteTweet } from '@/features/tweets/hooks/useDeleteTweet';
import { useUpdateTweet } from '@/features/tweets/hooks/useUpdateTweet';
import { useUserTweets } from '@/features/tweets/hooks/useUserTweets';
import type { Tweet } from '@/features/tweets/types/tweet.types';
import { usePersistedDraft } from '@/hooks/usePersistedDraft';
import { useSavedConfirmation } from '@/hooks/useSavedConfirmation';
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
	const saveFeedback = useSavedConfirmation();

	const [editingTweetId, setEditingTweetId] = useState<string | null>(null);
	const [editContent, setEditContent] = useState('');
	const [deletingTweet, setDeletingTweet] = useState<Tweet | null>(null);
	const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
	const [peekConsumed, setPeekConsumed] = useState(false);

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
		saveFeedback.resetSaved();
		setOpenSwipeId(null);
		setPeekConsumed(true);
		setEditingTweetId(tweet._id);
		setEditContent(tweet.content);
	};

	const cancelEdit = () => {
		saveFeedback.resetSaved();
		tweetEditDraft.clearDraft();
		setEditingTweetId(null);
		setEditContent('');
	};

	const saveEdit = (tweetId: string) => {
		if (saveFeedback.isSaved || updateTweetMutation.isPending) return;
		const trimmed = editContent.trim();
		if (!trimmed) return;

		updateTweetMutation.mutate(
			{ tweetId, content: trimmed },
			{
				onSuccess: () => {
					tweetEditDraft.clearDraft();
					saveFeedback.triggerSaved(() => {
						setEditingTweetId(null);
						setEditContent('');
					});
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
					<div className="space-y-2.5">
						<p className="text-xs text-[var(--muted-foreground)]">
							Swipe left on a tweet to reveal actions.
						</p>
						<div className="space-y-3">
							{tweets.map((tweet, index) => {
								const isEditing = editingTweetId === tweet._id;

								const article = (
									<article className="rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-4">
										{isEditing ? (
											<div className="space-y-3">
												<DraftStatusBanner
													visible={
														tweetEditDraft.isRestored
													}
													onDiscard={
														tweetEditDraft.discardDraft
													}
													disabled={
														updateTweetMutation.isPending
													}
												/>
												<Textarea
													value={editContent}
													onChange={(e) => {
														const next =
															e.target.value;
														setEditContent(next);
														tweetEditDraft.saveDraft(
															{ content: next },
														);
													}}
													rows={3}
													maxLength={TWEET_MAX_LENGTH}
												/>
												<div className="flex items-center justify-between">
													<span className="text-xs text-[var(--muted-foreground)]">
														{TWEET_MAX_LENGTH -
															editContent.length}{' '}
														characters left
													</span>
													<div className="flex items-center gap-2">
														<Button
															type="button"
															variant="outline"
															size="sm"
															onClick={cancelEdit}
															disabled={
																updateTweetMutation.isPending ||
																saveFeedback.isSaved
															}
														>
															Cancel
														</Button>
														<SaveButton
															type="button"
															size="sm"
															onClick={() =>
																saveEdit(
																	tweet._id,
																)
															}
															isPending={
																updateTweetMutation.isPending
															}
															isSaved={
																saveFeedback.isSaved
															}
															disabled={
																!editContent.trim() ||
																saveFeedback.isSaved
															}
														/>
													</div>
												</div>
											</div>
										) : (
											<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
												<div className="min-w-0 flex-1 space-y-2">
													<Link
														to={`/tweets/${tweet._id}`}
														draggable={false}
														className="block whitespace-pre-wrap text-[15px] leading-relaxed text-[var(--foreground)]"
													>
														{tweet.content}
													</Link>
													<div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)]">
														<span className="metadata-text tabular-numerics">
															{formatUploadTime(
																tweet.createdAt,
															)}
														</span>
														<span className="inline-flex items-center gap-1">
															<HeartIcon
																size={14}
															/>
															<span className="tabular-numerics">
																{tweet.likesCount ??
																	0}
															</span>
														</span>
														<span className="inline-flex items-center gap-1">
															<ChatCircleIcon
																size={14}
															/>
															{tweet.commentsCount ??
																0}
														</span>
													</div>
												</div>
											</div>
										)}
									</article>
								);

								return (
									<SwipeActionRow
										key={tweet._id}
										disabled={isEditing}
										isOpen={openSwipeId === tweet._id}
										onOpenChange={(open) => {
											if (open) setPeekConsumed(true);
											setOpenSwipeId((current) =>
												open
													? tweet._id
													: current === tweet._id
														? null
														: current,
											);
										}}
										playPeekHint={
											index === 0 &&
											!peekConsumed &&
											!isEditing
										}
										onPeekComplete={() =>
											setPeekConsumed(true)
										}
										actionsAriaLabel="Tweet actions"
										actions={[
											{
												id: 'edit',
												label: 'Edit',
												icon: (
													<PencilSimpleIcon
														size={18}
													/>
												),
												variant: 'primary',
												ariaLabel: 'Edit tweet',
												onClick: () => startEdit(tweet),
											},
											{
												id: 'delete',
												label: 'Delete',
												icon: <TrashIcon size={18} />,
												variant: 'destructive',
												ariaLabel: 'Delete tweet',
												onClick: () =>
													setDeletingTweet(tweet),
											},
										]}
									>
										{article}
									</SwipeActionRow>
								);
							})}
						</div>
					</div>
				)}
			</LoadingTransition>

			<ConfirmDeleteModal
				open={!!deletingTweet}
				onOpenChange={(open) => {
					if (!open) setDeletingTweet(null);
				}}
				title="Delete tweet"
				description="This tweet will be removed from your channel and feeds. You can undo for 5 seconds after deleting."
				itemPreview={
					deletingTweet ? (
						<p className="line-clamp-3 font-normal text-[var(--foreground)]">
							{deletingTweet.content}
						</p>
					) : undefined
				}
				isPending={deleteTweetMutation.isPending}
				onConfirm={() => {
					if (!deletingTweet) return;
					deleteTweetMutation.mutate(deletingTweet._id, {
						onSuccess: () => setDeletingTweet(null),
					});
				}}
			/>
		</div>
	);
}
