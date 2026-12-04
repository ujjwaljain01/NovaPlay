import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
	ArrowSquareOutIcon,
	CheckCircleIcon,
	HashIcon,
	PaperPlaneRightIcon,
	WarningCircleIcon,
} from '@/components/icons';

import { DraftStatusBanner } from '@/components/common/DraftStatusBanner';
import { LogoLoader } from '@/components/common/LogoLoader';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { TWEET_MAX_LENGTH } from '@/constants/tweet';
import { useAuthStore } from '@/features/auth/auth.store';
import { usePersistedDraft } from '@/hooks/usePersistedDraft';
import { getAvatarSrc } from '@/lib/media-fallback';
import { cn } from '@/lib/utils';
import { useCreateTweet } from '../hooks/useCreateTweet';
import type { Tweet } from '../types/tweet.types';
import {
	getTweetCharacterCount,
	tweetCreateSchema,
	type TweetCreateFormValues,
} from '../validation/tweet.schema';

const extractTweetErrorMessage = (error: unknown): string | null => {
	if (!error || typeof error !== 'object') return null;
	const maybeAxios = error as {
		response?: { data?: { message?: string } };
		message?: string;
	};
	return (
		maybeAxios.response?.data?.message ||
		maybeAxios.message ||
		'Failed to post tweet. Please try again.'
	);
};

export function TweetCreateSection() {
	const user = useAuthStore((s) => s.user);
	const createTweetMutation = useCreateTweet();
	const [publishedTweet, setPublishedTweet] = useState<Tweet | null>(null);
	const initialDraft = useMemo(() => ({ content: '' }), []);

	const {
		restoredDraft,
		isRestored,
		saveDraft,
		clearDraft,
		discardDraft,
	} = usePersistedDraft<TweetCreateFormValues>({
		flow: 'tweet-create',
		entityId: 'page',
		userId: user?._id,
		enabled: Boolean(user),
		initialData: initialDraft,
		isEmpty: (d) => !d.content.trim(),
	});

	const {
		control,
		register,
		handleSubmit,
		reset,
		formState: { errors },
	} = useForm<TweetCreateFormValues>({
		resolver: zodResolver(tweetCreateSchema),
		defaultValues: restoredDraft ?? initialDraft,
	});

	const contentValue = useWatch({ control, name: 'content' }) ?? '';

	useEffect(() => {
		if (publishedTweet) return;
		saveDraft({ content: contentValue });
	}, [contentValue, publishedTweet, saveDraft]);

	const handleDiscardDraft = () => {
		discardDraft();
		reset(initialDraft);
	};
	const characterCount = getTweetCharacterCount(contentValue);
	const remaining = TWEET_MAX_LENGTH - characterCount;
	const isOverLimit = remaining < 0;

	const initials =
		user?.fullName
			?.split(' ')
			.map((n) => n[0])
			.join('')
			.slice(0, 2)
			.toUpperCase() ?? 'U';

	const submitTweet = (values: TweetCreateFormValues) => {
		createTweetMutation.mutate(values.content, {
			onSuccess: (created) => {
				clearDraft();
				setPublishedTweet(created);
				reset({ content: '' });
			},
		});
	};

	const handleCreateAnother = () => {
		clearDraft();
		createTweetMutation.reset();
		setPublishedTweet(null);
		reset({ content: '' });
	};

	if (publishedTweet) {
		return (
			<section className="surface-hover rounded-[4px] border border-border bg-card p-6 text-card-foreground shadow-none">
				<div className="space-y-4 rounded-[4px] border border-success/40 bg-success/10 p-6 text-center">
					<CheckCircleIcon size={40} className="mx-auto text-success" />
					<div className="space-y-1">
						<h2 className="section-title text-foreground">
							Tweet Published
						</h2>
						<p className="mx-auto max-w-lg whitespace-pre-wrap break-words text-sm text-muted-foreground">
							&ldquo;{publishedTweet.content}&rdquo;
						</p>
					</div>
					<div className="flex flex-wrap items-center justify-center gap-2.5">
						<Link
							to={`/tweets/${publishedTweet._id}`}
							className="primary-action inline-flex h-9 items-center justify-center gap-2 rounded-[3px] bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
						>
							<span>View Tweet</span>
							<ArrowSquareOutIcon size={18} />
						</Link>
						<Button
							type="button"
							variant="outline"
							onClick={handleCreateAnother}
							className="rounded-[3px]"
						>
							Create Another Tweet
						</Button>
					</div>
				</div>
			</section>
		);
	}

	const serverError = createTweetMutation.isError
		? extractTweetErrorMessage(createTweetMutation.error)
		: null;

	return (
		<section className="surface-hover rounded-[4px] border border-border bg-card p-6 text-card-foreground shadow-none">
			<div className="mb-5 space-y-1">
				<h2 className="section-title text-foreground">Create Tweet</h2>
				<p className="text-sm text-muted-foreground">
					Share a thought, channel update, or discussion starter with your
					followers.
				</p>
			</div>

			<form
				onSubmit={handleSubmit(submitTweet)}
				className="space-y-5"
				noValidate
			>
				<DraftStatusBanner
					visible={isRestored}
					onDiscard={handleDiscardDraft}
					disabled={createTweetMutation.isPending}
				/>
				{user && (
					<div className="flex items-center gap-3 rounded-[3px] border border-border/60 bg-muted/30 px-3.5 py-2.5">
						<Avatar className="h-9 w-9 shrink-0 ring-1 ring-border">
							<AvatarImage
								src={getAvatarSrc(user.avatar)}
								alt={user.fullName}
							/>
							<AvatarFallback className="bg-muted/40 text-xs font-semibold text-foreground">
								{initials}
							</AvatarFallback>
						</Avatar>
						<div className="min-w-0">
							<p className="truncate text-sm font-semibold text-foreground">
								{user.fullName}
							</p>
							<p className="truncate text-xs text-muted-foreground">
								@{user.username}
							</p>
						</div>
					</div>
				)}

				<div className="space-y-1.5">
					<Label htmlFor="create-tweet-content">Tweet Content</Label>
					<Textarea
						id="create-tweet-content"
						placeholder="What's on your mind? Add #hashtags to help viewers discover your post..."
						rows={5}
						disabled={createTweetMutation.isPending}
						aria-invalid={Boolean(errors.content) || isOverLimit}
						className="resize-y rounded-[3px]"
						{...register('content')}
					/>
					<div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
						<span className="inline-flex items-center gap-1 text-muted-foreground">
							<HashIcon size={14} />
							<span>Hashtags are indexed automatically on publish.</span>
						</span>
						<span
							className={cn(
								'font-mono font-medium',
								isOverLimit
									? 'text-destructive'
									: remaining <= 30
										? 'text-warning'
										: 'text-muted-foreground',
							)}
						>
							{remaining} / {TWEET_MAX_LENGTH} left
						</span>
					</div>
					{errors.content && (
						<p className="text-xs text-destructive">{errors.content.message}</p>
					)}
				</div>

				{serverError && (
					<div
						role="alert"
						className="flex flex-col gap-3 rounded-[3px] border border-destructive/40 bg-destructive/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
					>
						<div className="flex items-start gap-2.5 text-destructive">
							<WarningCircleIcon size={18} className="mt-0.5 shrink-0" />
							<p className="font-medium">{serverError}</p>
						</div>
						<Button
							type="submit"
							variant="outline"
							size="sm"
							disabled={createTweetMutation.isPending}
							className="shrink-0 rounded-[3px] border-destructive/40 text-destructive hover:bg-destructive/10"
						>
							Retry
						</Button>
					</div>
				)}

				<div className="flex items-center justify-end gap-3 pt-1">
					<Button
						type="button"
						variant="outline"
						disabled={createTweetMutation.isPending || !contentValue}
						onClick={() => {
							clearDraft();
							createTweetMutation.reset();
							reset({ content: '' });
						}}
						className="rounded-[3px]"
					>
						Clear
					</Button>
					<Button
						type="submit"
						disabled={createTweetMutation.isPending}
						className="gap-2 rounded-[3px]"
					>
						{createTweetMutation.isPending ? (
							<LogoLoader size="xs" inline />
						) : (
							<PaperPlaneRightIcon size={18} weight="regular" />
						)}
						<span>
							{createTweetMutation.isPending ? 'Posting...' : 'Post Tweet'}
						</span>
					</Button>
				</div>
			</form>
		</section>
	);
}
