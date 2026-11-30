import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftIcon, ChatTeardropTextIcon } from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { CommentSection } from '@/features/comments/components/CommentSection';
import {
	TweetDetailCard,
	useTweet,
} from '@/features/tweets';
import { ROUTES } from '@/routes/route-paths';

export default function TweetWatchPage() {
	const { tweetId = '' } = useParams<{ tweetId: string }>();
	const navigate = useNavigate();
	const location = useLocation();
	const commentsSectionRef = useRef<HTMLDivElement>(null);

	const { data: tweet, isLoading, isError } = useTweet(tweetId);

	useEffect(() => {
		if (location.hash === '#comments' && tweet) {
			commentsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
			return;
		}
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}, [tweetId, location.hash, tweet]);

	const handleBack = () => {
		if (window.history.length > 1) {
			navigate(-1);
			return;
		}
		navigate(ROUTES.HOME);
	};

	const handleFocusComments = () => {
		commentsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
		const textarea = commentsSectionRef.current?.querySelector('textarea');
		textarea?.focus();
	};

	return (
		<ErrorBoundary>
			<div className="mx-auto max-w-3xl space-y-6 px-6 py-6 xl:px-8">
				<div className="flex items-center gap-3">
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={handleBack}
						className="gap-1.5 rounded-[3px] px-3 text-sm font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
					>
						<ArrowLeftIcon size={16} />
						<span>Back</span>
					</Button>
				</div>

				<LoadingTransition
					isLoading={isLoading}
					size="lg"
					placement="page"
					ariaLabel="Loading tweet"
				>
					{isError || !tweet ? (
						<EmptyState
							icon={<ChatTeardropTextIcon size={44} />}
							title="Tweet not found"
							description="This tweet may have been deleted or the link is invalid."
							action={
								<Link to={ROUTES.HOME}>
									<Button variant="outline" className="rounded-[3px]">
										Back to Home
									</Button>
								</Link>
							}
						/>
					) : (
						<>
							<TweetDetailCard
								tweet={tweet}
								onCommentClick={handleFocusComments}
							/>

							<Separator className="my-6 bg-[var(--border)]/60" />

							<div id="comments" ref={commentsSectionRef}>
								<CommentSection
									targetId={tweet._id}
									enableReplies
									totalCommentsCount={tweet.commentsCount}
								/>
							</div>
						</>
					)}
				</LoadingTransition>
			</div>
		</ErrorBoundary>
	);
}
