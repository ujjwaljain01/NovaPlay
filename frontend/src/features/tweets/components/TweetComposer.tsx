import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DraftStatusBanner } from '@/components/common/DraftStatusBanner';
import { LogoLoader } from '@/components/common/LogoLoader';
import { PaperPlaneRightIcon } from '@/components/icons';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { TWEET_MAX_LENGTH } from '@/constants/tweet';
import { useAuthStore } from '@/features/auth/auth.store';
import { usePersistedDraft } from '@/hooks/usePersistedDraft';
import { getAvatarSrc } from '@/lib/media-fallback';
import { useCreateTweet } from '../hooks/useCreateTweet';

interface TweetComposerProps {
	placeholder?: string;
	draftScope?: string;
	onSuccess?: () => void;
}

export function TweetComposer({
	placeholder = "What's happening on your mind?",
	draftScope = 'feed',
	onSuccess,
}: TweetComposerProps) {
	const { user, isAuthenticated } = useAuthStore();
	const createTweetMutation = useCreateTweet();
	const initialDraft = useMemo(() => ({ content: '' }), []);
	const [content, setContent] = useState('');

	const {
		restoredDraft,
		isRestored,
		saveDraft,
		clearDraft,
		discardDraft,
	} = usePersistedDraft<{ content: string }>({
		flow: 'tweet-composer',
		entityId: draftScope,
		userId: user?._id,
		enabled: Boolean(isAuthenticated && user),
		initialData: initialDraft,
		isEmpty: (d) => !d.content.trim(),
		onDiscard: () => setContent(''),
	});

	const [hydratedScope, setHydratedScope] = useState<string | null>(null);
	const hydrationToken = `${draftScope}:${user?._id ?? ''}`;
	if (hydratedScope !== hydrationToken) {
		setHydratedScope(hydrationToken);
		if (restoredDraft?.content) {
			setContent(restoredDraft.content);
		}
	}

	if (!isAuthenticated || !user) {
		return (
			<div className="flex items-center justify-between rounded-[4px] border border-border/80 bg-card/60 p-4">
				<p className="text-sm text-muted-foreground">
					Sign in to join the conversation and post updates.
				</p>
				<Link to="/login">
					<Button size="sm" className="rounded-[3px] font-medium">
						Sign In
					</Button>
				</Link>
			</div>
		);
	}

	const initials = user.fullName
		?.split(' ')
		.map((n) => n[0])
		.join('')
		.slice(0, 2)
		.toUpperCase() ?? 'U';

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		if (!content.trim() || createTweetMutation.isPending) return;

		createTweetMutation.mutate(content.trim(), {
			onSuccess: () => {
				clearDraft();
				setContent('');
				onSuccess?.();
			},
		});
	};

	return (
		<form
			onSubmit={handleSubmit}
			className="surface-hover rounded-[4px] border border-border/80 bg-card p-4 shadow-none focus-within:border-border focus-within:ring-1 focus-within:ring-ring"
		>
			<DraftStatusBanner
				visible={isRestored}
				onDiscard={discardDraft}
				disabled={createTweetMutation.isPending}
				className="mb-3"
			/>

			<div className="flex gap-3">
				<Avatar className="h-9 w-9 shrink-0 ring-1 ring-border">
					<AvatarImage src={getAvatarSrc(user.avatar)} alt={user.fullName} />
					<AvatarFallback className="bg-muted/40 text-xs font-semibold text-foreground">
						{initials}
					</AvatarFallback>
				</Avatar>

				<div className="flex-1">
					<Textarea
						placeholder={placeholder}
						value={content}
						onChange={(e) => {
							const next = e.target.value;
							setContent(next);
							saveDraft({ content: next });
						}}
						rows={3}
						className="w-full resize-none border-0 bg-transparent p-0 text-sm focus-visible:ring-0 focus-visible:outline-none placeholder:text-muted-foreground/70"
						maxLength={TWEET_MAX_LENGTH}
					/>

					<div className="mt-3 flex items-center justify-between border-t border-border/40 pt-3">
						<span className="text-xs text-muted-foreground">
							{TWEET_MAX_LENGTH - content.length} characters left
						</span>

						<Button
							type="submit"
							size="sm"
							disabled={!content.trim() || createTweetMutation.isPending}
							className="gap-2 rounded-[3px] px-4"
						>
							{createTweetMutation.isPending ? (
								<LogoLoader size="xs" inline />
							) : (
								<PaperPlaneRightIcon size={18} weight="regular" />
							)}
							<span>Post</span>
						</Button>
					</div>
				</div>
			</div>
		</form>
	);
}
