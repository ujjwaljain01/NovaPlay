import { Link } from 'react-router-dom';
import { PrefetchLink } from '@/components/common/PrefetchLink';
import { PlaylistIcon } from '@/components/icons';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { TweetCard } from '@/features/tweets/components/TweetCard';
import { formatDuration } from '@/lib/format-duration';
import { formatUploadTime } from '@/lib/format-upload-time';
import { formatViews } from '@/lib/format-views';
import { DEFAULT_THUMBNAIL_URL, getAvatarSrc, getThumbnailSrc } from '@/lib/media-fallback';
import { transformSearchTweetToTweet } from '../transformers/search-tweet.transformer';
import type { SearchResult } from '../types/search.schemas';

interface SearchResultCardProps {
	result: SearchResult;
}

export function SearchResultCard({ result }: SearchResultCardProps) {
	if (result.contentType === 'video') {
		return (
			<article className="search-result-card surface-hover group flex flex-col gap-4 bg-card p-3 sm:flex-row">
				<PrefetchLink
					to={`/watch/${result._id}`}
					className="video-thumbnail relative aspect-video w-full shrink-0 overflow-hidden rounded-sm bg-muted sm:w-72 md:w-80"
				>
					<img
						src={getThumbnailSrc(result.thumbnailUrl)}
						alt={result.title}
						onError={(e) => {
							if (e.currentTarget.src !== DEFAULT_THUMBNAIL_URL) {
								e.currentTarget.src = DEFAULT_THUMBNAIL_URL;
							}
						}}
						className="h-full w-full object-cover"
						loading="lazy"
					/>
					<span className="video-duration absolute right-2 bottom-2 z-2 rounded-xs bg-black/85 px-1.5 py-0.5 text-[11px] font-semibold text-white">
						{formatDuration(result.duration)}
					</span>
				</PrefetchLink>

				<div className="flex min-w-0 flex-1 flex-col justify-start space-y-2 py-0.5">
					<PrefetchLink
						to={`/watch/${result._id}`}
						className="card-title text-foreground"
					>
						{result.title}
					</PrefetchLink>

					<p className="metadata-text tabular-numerics">
						{formatViews(result.views)} views •{' '}
						<span className="timestamp-text">
							{formatUploadTime(result.createdAt)}
						</span>
					</p>

					<PrefetchLink
						to={`/channel/${result.owner.username}`}
						className="metadata-text inline-flex w-fit items-center gap-2 py-0.5 font-medium transition-colors hover:text-foreground"
					>
						<Avatar className="h-6 w-6">
							<AvatarImage
								src={getAvatarSrc(result.owner.avatar)}
								alt={result.owner.fullName}
							/>
							<AvatarFallback>
								{result.owner.fullName.slice(0, 2).toUpperCase()}
							</AvatarFallback>
						</Avatar>
						<span className="truncate">{result.owner.fullName}</span>
					</PrefetchLink>

					<p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
						{result.description}
					</p>
				</div>
			</article>
		);
	}

	if (result.contentType === 'channel') {
		return (
			<PrefetchLink
				to={`/channel/${result.username}`}
				className="search-result-card surface-hover flex items-center gap-4 bg-card p-4"
			>
				<Avatar className="h-14 w-14 shrink-0 ring-1 ring-border">
					<AvatarImage
						src={getAvatarSrc(result.avatar)}
						alt={result.fullName}
					/>
					<AvatarFallback>
						{result.fullName.slice(0, 2).toUpperCase()}
					</AvatarFallback>
				</Avatar>
				<div className="min-w-0 flex-1">
					<h3 className="card-title text-foreground">
						{result.fullName}
					</h3>
					<p className="metadata-text truncate">
						@{result.username}
					</p>
				</div>
				<span className="rounded-[3px] bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
					Channel
				</span>
			</PrefetchLink>
		);
	}

	if (result.contentType === 'playlist') {
		return (
			<Link
				to={`/playlists/${result._id}`}
				className="search-result-card surface-hover flex items-center gap-4 bg-card p-4"
			>
				<div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-[3px] bg-muted text-muted-foreground">
					<PlaylistIcon size={24} />
				</div>
				<div className="min-w-0 flex-1 space-y-1">
					<h3 className="card-title text-foreground">
						{result.name}
					</h3>
					<p className="metadata-text line-clamp-1">
						{result.description}
					</p>
					<p className="metadata-text">
						By {result.owner.fullName}
					</p>
				</div>
			</Link>
		);
	}

	return <TweetCard tweet={transformSearchTweetToTweet(result)} />;
}
