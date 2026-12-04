import { useEffect, useId, useRef, useState } from 'react';
import { useAuthStore } from '@/features/auth/auth.store';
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
	const addCommentMutation = useAddComment(targetId);
	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const textareaId = useId();
	const errorId = useId();
	const [content, setContent] = useState(initialContent);
	const [prevInitialContent, setPrevInitialContent] = useState(initialContent);
	const [isFocused, setIsFocused] = useState(defaultExpanded);
	const [validationError, setValidationError] = useState<string | null>(null);

	if (initialContent !== prevInitialContent) {
		setPrevInitialContent(initialContent);
		setContent(initialContent);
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
			<div className="flex items-center justify-between rounded-[3px] border border-[var(--border)]/60 bg-[var(--muted)]/30 p-3.5">
				<p className="text-sm text-[var(--muted-foreground)]">
					Sign in to add a comment
				</p>
				<Link to="/login">
					<Button size="sm" variant="outline" className="rounded-[3px]">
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
			? 'Unable to post comment. Please try again.'
			: null);

	const resetInput = () => {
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
						if (validationError && nextValue.trim()) {
							setValidationError(null);
						}
					}}
					onFocus={() => setIsFocused(true)}
					autoFocus={autoFocus}
					maxLength={320}
					rows={isFocused ? (compact ? 2 : 3) : 1}
					aria-invalid={Boolean(activeError)}
					aria-describedby={activeError ? errorId : undefined}
					className={cn(
						'w-full resize-none rounded-[3px] border-[var(--border)] bg-[var(--muted)]/40 text-sm text-[var(--foreground)] transition-all focus-visible:border-border focus-visible:bg-[var(--background)]',
						compact ? 'p-2.5' : 'p-3',
					)}
				/>

				{activeError ? (
					<FormMessage id={errorId} className="text-xs text-[var(--destructive)]">
						{activeError}
					</FormMessage>
				) : null}

				{isFocused && (
					<div className="flex items-center justify-end gap-2 pt-1">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							disabled={isPending}
							onClick={handleCancel}
							className="rounded-[3px] text-xs"
						>
							Cancel
						</Button>
						<Button
							type="submit"
							size="sm"
							disabled={!content.trim() || isPending}
							aria-busy={isPending}
							className="gap-1.5 rounded-[3px] px-4 text-xs font-semibold"
						>
							{isPending ? (
								<LogoLoader size="xs" inline />
							) : (
								<PaperPlaneRightIcon size={14} weight="regular" />
							)}
							<span>{submitLabel}</span>
						</Button>
					</div>
				)}
			</div>
		</form>
	);
}
