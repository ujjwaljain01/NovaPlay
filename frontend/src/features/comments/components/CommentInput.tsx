import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { DraftStatusBanner } from '@/components/common/DraftStatusBanner';
import { useAuthStore } from '@/features/auth/auth.store';
import { usePersistedDraft } from '@/hooks/usePersistedDraft';
import { isOfflineMutationError } from '@/lib/network-status';
import { useAddComment } from '../hooks/useAddComment';
import { FormMessage } from '@/components/form/FormMessage';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Link } from 'react-router-dom';
import { PaperPlaneRightIcon } from '@/components/icons';
import { LogoLoader } from '@/components/common/LogoLoader';
import { getAvatarSrc } from '@/lib/media-fallback';
import { cn } from '@/lib/utils';

interface CommentInputProps {
	targetId?: string;
	draftKey?: { flow: string; entityId: string };
	onSubmitContent?: (
		content: string,
		callbacks: { onSuccess: () => void },
	) => void;
	isPending?: boolean;
	initialContent?: string;
	placeholder?: string;
	label?: string;
	errorMessage?: string;
	submitLabel?: string;
	autoFocus?: boolean;
	defaultExpanded?: boolean;
	onCancel?: () => void;
	compact?: boolean;
}

export function CommentInput({
	targetId = '',
	draftKey,
	onSubmitContent,
	isPending: isPendingProp,
	initialContent = '',
	placeholder = 'Add a comment...',
	label,
	errorMessage,
	submitLabel = 'Comment',
	autoFocus = false,
	defaultExpanded = false,
	onCancel,
	compact = false,
}: CommentInputProps) {
	const { user, isAuthenticated } = useAuthStore();
	const shouldReduceMotion = useReducedMotion();
	const addCommentMutation = useAddComment(targetId);
	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const textareaId = useId();
	const errorId = useId();

	const resolvedDraftKey = draftKey ?? {
		flow: 'comment-create',
		entityId: targetId || 'default',
	};
	const draftInitialData = useMemo(
		() => ({ content: initialContent }),
		[initialContent],
	);
	const [content, setContent] = useState(initialContent);
	const [prevInitialContent, setPrevInitialContent] = useState(initialContent);
	const [isFocused, setIsFocused] = useState(defaultExpanded);
	const [validationError, setValidationError] = useState<string | null>(null);

	const {
		restoredDraft,
		isRestored,
		saveDraft,
		clearDraft,
		discardDraft,
	} = usePersistedDraft<{ content: string }>({
		flow: resolvedDraftKey.flow,
		entityId: resolvedDraftKey.entityId,
		userId: user?._id,
		enabled: Boolean(
			isAuthenticated && user && (draftKey !== undefined || targetId),
		),
		initialData: draftInitialData,
		isEmpty: (d) => !d.content.trim(),
		isEqual: (a, b) => a.content.trim() === b.content.trim(),
		onDiscard: () => {
			setContent(initialContent);
			setValidationError(null);
		},
	});

	const [hydratedDraftKey, setHydratedDraftKey] = useState<string | null>(null);
	const draftHydrationToken = `${resolvedDraftKey.flow}:${resolvedDraftKey.entityId}:${user?._id ?? ''}`;
	if (hydratedDraftKey !== draftHydrationToken) {
		setHydratedDraftKey(draftHydrationToken);
		if (restoredDraft?.content) {
			setContent(restoredDraft.content);
			setIsFocused(true);
		}
	}

	if (initialContent !== prevInitialContent) {
		setPrevInitialContent(initialContent);
		setContent(restoredDraft?.content ?? initialContent);
	}

	useEffect(() => {
		if (!autoFocus) return;
		const el = textareaRef.current;
		if (!el) return;
		el.focus();
		const length = el.value.length;
		el.setSelectionRange(length, length);
	}, [autoFocus]);

	const isPending = isPendingProp ?? addCommentMutation.isPending;

	if (!isAuthenticated || !user) {
		return (
			<div className="flex items-center justify-between gap-3 rounded-[3px] border border-[var(--border)]/60 bg-[var(--muted)]/30 p-3.5">
				<p className="text-sm text-[var(--muted-foreground)]">
					Sign in to add a comment
				</p>
				<Link to="/login">
					<Button
						size="sm"
						variant="outline"
						className="min-h-11 rounded-[3px] px-4 sm:min-h-8"
					>
						Sign In
					</Button>
				</Link>
			</div>
		);
	}

	const initials =
		user.fullName
			?.split(' ')
			.map((n) => n[0])
			.join('')
			.slice(0, 2)
			.toUpperCase() ?? 'U';

	const accessibleLabel =
		label ?? (placeholder.replace(/\.+$/, '').trim() || 'Add a comment');
	const activeError =
		errorMessage ??
		validationError ??
		(!onSubmitContent && addCommentMutation.isError
			? isOfflineMutationError(addCommentMutation.error)
				? addCommentMutation.error.message
				: 'Unable to post comment. Please try again.'
			: null);

	const resetInput = () => {
		clearDraft();
		setContent('');
		setIsFocused(false);
		setValidationError(null);
	};

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		const trimmed = content.trim();
		if (isPending) return;
		if (!trimmed) {
			setValidationError('Please enter a comment before submitting.');
			textareaRef.current?.focus();
			return;
		}
		setValidationError(null);

		if (onSubmitContent) {
			onSubmitContent(trimmed, { onSuccess: resetInput });
			return;
		}

		addCommentMutation.mutate(trimmed, {
			onSuccess: resetInput,
		});
	};

	const handleCancel = () => {
		resetInput();
		onCancel?.();
	};

	return (
		<form onSubmit={handleSubmit} className="flex gap-3">
			<Avatar
				className={cn(
					'shrink-0 ring-1 ring-[var(--border)]',
					compact ? 'h-7 w-7' : 'h-9 w-9',
				)}
			>
				<AvatarImage src={getAvatarSrc(user.avatar)} alt={user.fullName} />
				<AvatarFallback className="bg-muted/40 text-xs font-medium text-foreground">
					{initials}
				</AvatarFallback>
			</Avatar>

			<div className="flex-1 space-y-2">
				<DraftStatusBanner
					visible={isRestored}
					onDiscard={discardDraft}
					disabled={isPending}
				/>
				<Label htmlFor={textareaId} className="sr-only">
					{accessibleLabel}
				</Label>
				<Textarea
					id={textareaId}
					ref={textareaRef}
					placeholder={placeholder}
					value={content}
					onChange={(e) => {
						const nextValue = e.target.value;
						setContent(nextValue);
						saveDraft({ content: nextValue });
						if (validationError && nextValue.trim()) {
							setValidationError(null);
						}
						if (!onSubmitContent && addCommentMutation.isError) {
							addCommentMutation.reset();
						}
					}}
					onFocus={() => setIsFocused(true)}
					autoFocus={autoFocus}
					maxLength={320}
					rows={isFocused ? (compact ? 2 : 3) : 1}
					aria-invalid={Boolean(activeError)}
					aria-describedby={activeError ? errorId : undefined}
					className={cn(
						'w-full resize-none rounded-[3px] border-[var(--border)] bg-[var(--muted)]/40 text-base text-[var(--foreground)] transition-colors duration-150 focus-visible:border-ring focus-visible:bg-[var(--background)] focus-visible:ring-2 focus-visible:ring-ring/50 sm:text-sm',
						compact ? 'p-2.5' : 'p-3',
					)}
				/>

				<FormMessage id={errorId} message={activeError ?? undefined} className="text-xs" />

				<AnimatePresence initial={false}>
					{isFocused ? (
						<motion.div
							key="comment-actions"
							initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
							animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
							exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
							transition={{
								duration: shouldReduceMotion ? 0 : 0.16,
								ease: [0.22, 1, 0.36, 1],
							}}
							className="flex flex-wrap items-center justify-between gap-2 overflow-hidden pt-1"
						>
							<span className="tabular-numerics text-[11px] text-[var(--muted-foreground)]">
								{content.length}/320
							</span>
							<div className="flex items-center gap-2 ml-auto">
								<Button
									type="button"
									variant="ghost"
									size="sm"
									disabled={isPending}
									onClick={handleCancel}
									className="min-h-11 rounded-[3px] px-4 text-xs sm:min-h-8 sm:px-3"
								>
									Cancel
								</Button>
								<Button
									type="submit"
									size="sm"
									disabled={!content.trim() || isPending}
									aria-busy={isPending}
									className="min-h-11 gap-1.5 rounded-[3px] px-4 text-xs font-semibold transition-transform duration-150 active:scale-[0.98] sm:min-h-8"
								>
									{isPending ? (
										<LogoLoader size="xs" inline />
									) : (
										<PaperPlaneRightIcon size={14} weight="regular" />
									)}
									<span>{submitLabel}</span>
								</Button>
							</div>
						</motion.div>
					) : null}
				</AnimatePresence>
			</div>
		</form>
	);
}
