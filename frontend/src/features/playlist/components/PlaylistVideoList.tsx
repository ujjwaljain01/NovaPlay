import {
	useEffect,
	useRef,
	useState,
	type KeyboardEvent,
} from 'react';
import {
	Reorder,
	useDragControls,
	useReducedMotion,
} from 'motion/react';
import type { PlaylistVideoStub } from '../types/playlist.schemas';
import {
	buildPlaylistReorderAnnouncement,
	haveSameVideoOrder,
	swapVideoAtOffset,
} from '../utils/playlist-reorder.utils';
import { PlaylistVideoRow } from './PlaylistVideoRow';

interface SortablePlaylistVideoItemProps {
	video: PlaylistVideoStub;
	index: number;
	isDragging: boolean;
	isShivering: boolean;
	isRemoving: boolean;
	setHandleRef: (videoId: string, node: HTMLButtonElement | null) => void;
	onHandlePointerDown: () => void;
	onDragStart: (videoId: string) => void;
	onDragEnd: () => void;
	onHandleKeyDown: (
		event: KeyboardEvent<HTMLButtonElement>,
		videoId: string,
		index: number,
	) => void;
	onRemove?: (videoId: string) => void;
}

function SortablePlaylistVideoItem({
	video,
	index,
	isDragging,
	isShivering,
	isRemoving,
	setHandleRef,
	onHandlePointerDown,
	onDragStart,
	onDragEnd,
	onHandleKeyDown,
	onRemove,
}: SortablePlaylistVideoItemProps) {
	const dragControls = useDragControls();
	const shouldReduceMotion = useReducedMotion();

	return (
		<Reorder.Item
			as="li"
			value={video}
			dragListener={false}
			dragControls={dragControls}
			onDragStart={() => onDragStart(video._id)}
			onDragEnd={onDragEnd}
			transition={shouldReduceMotion ? { duration: 0 } : undefined}
			className={isDragging ? 'relative z-10 list-none' : 'relative list-none'}
		>
			<PlaylistVideoRow
				_id={video._id}
				title={video.title}
				thumbnailUrl={video.thumbnailUrl}
				duration={video.duration}
				ownerName={video.owner?.fullName}
				canReorder
				isDragging={isDragging}
				isShivering={isShivering}
				isRemoving={isRemoving}
				dragHandleRef={(node) => setHandleRef(video._id, node)}
				onDragHandlePointerDown={(event) => {
					onHandlePointerDown();
					dragControls.start(event);
				}}
				onDragHandleKeyDown={(event) => onHandleKeyDown(event, video._id, index)}
				onRemove={onRemove}
			/>
		</Reorder.Item>
	);
}

export interface PlaylistVideoListProps {
	videos: PlaylistVideoStub[];
	isOwner: boolean;
	isEditing?: boolean;
	isRemoving?: boolean;
	onDraftReorder: (videos: PlaylistVideoStub[]) => void;
	onRemove?: (videoId: string) => void;
}

export function PlaylistVideoList({
	videos,
	isOwner,
	isEditing = false,
	isRemoving = false,
	onDraftReorder,
	onRemove,
}: PlaylistVideoListProps) {
	const shouldReduceMotion = useReducedMotion();
	const [dragDraftVideos, setDragDraftVideos] = useState<
		PlaylistVideoStub[] | null
	>(null);
	const [draggingId, setDraggingId] = useState<string | null>(null);
	const [isPressingHandle, setIsPressingHandle] = useState(false);
	const [announcement, setAnnouncement] = useState('');

	const dragStartVideosRef = useRef<PlaylistVideoStub[] | null>(null);
	const orderedDraftRef = useRef<PlaylistVideoStub[] | null>(null);
	const handleRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());

	const canEditOrder = isOwner && isEditing;
	const displayVideos = canEditOrder ? (dragDraftVideos ?? videos) : videos;
	const isShivering = canEditOrder && isPressingHandle && !shouldReduceMotion;

	useEffect(() => {
		if (!isPressingHandle) return;

		const clearPress = () => {
			setIsPressingHandle(false);
		};

		window.addEventListener('pointerup', clearPress);
		window.addEventListener('pointercancel', clearPress);
		window.addEventListener('blur', clearPress);

		return () => {
			window.removeEventListener('pointerup', clearPress);
			window.removeEventListener('pointercancel', clearPress);
			window.removeEventListener('blur', clearPress);
		};
	}, [isPressingHandle]);

	const setHandleRef = (videoId: string, node: HTMLButtonElement | null) => {
		if (node) {
			handleRefs.current.set(videoId, node);
		} else {
			handleRefs.current.delete(videoId);
		}
	};

	const handleHandlePointerDown = () => {
		setIsPressingHandle(true);
	};

	const handleDragStart = (videoId: string) => {
		setDraggingId(videoId);
		setIsPressingHandle(true);
		dragStartVideosRef.current = videos;
		orderedDraftRef.current = videos;
		setDragDraftVideos(videos);
	};

	const handleGroupReorder = (nextOrder: PlaylistVideoStub[]) => {
		if (!dragStartVideosRef.current) {
			dragStartVideosRef.current = videos;
		}
		orderedDraftRef.current = nextOrder;
		setDragDraftVideos(nextOrder);
	};

	const handleDragEnd = () => {
		const baseline = dragStartVideosRef.current ?? videos;
		const finalOrder = orderedDraftRef.current ?? baseline;

		setDraggingId(null);
		setIsPressingHandle(false);
		setDragDraftVideos(null);
		dragStartVideosRef.current = null;
		orderedDraftRef.current = null;

		if (!haveSameVideoOrder(baseline, finalOrder)) {
			onDraftReorder(finalOrder);
		}
	};

	const handleKeyDown = (
		event: KeyboardEvent<HTMLButtonElement>,
		videoId: string,
		index: number,
	) => {
		if (!canEditOrder || draggingId) return;

		let offset: -1 | 1 | null = null;
		if (event.key === 'ArrowUp') {
			offset = -1;
		} else if (event.key === 'ArrowDown') {
			offset = 1;
		}

		if (offset === null) return;

		event.preventDefault();
		const nextOrder = swapVideoAtOffset(videos, index, offset);
		if (!nextOrder) return;

		const movedVideo = nextOrder[index + offset];
		if (movedVideo) {
			setAnnouncement(
				buildPlaylistReorderAnnouncement(
					movedVideo.title,
					index + offset,
					nextOrder.length,
				),
			);
		}

		onDraftReorder(nextOrder);
		requestAnimationFrame(() => {
			handleRefs.current.get(videoId)?.focus();
		});
	};

	if (!canEditOrder) {
		return (
			<ul className="space-y-3" aria-label="Playlist videos">
				{videos.map((video) => (
					<li key={video._id} className="list-none">
						<PlaylistVideoRow
							_id={video._id}
							title={video.title}
							thumbnailUrl={video.thumbnailUrl}
							duration={video.duration}
							ownerName={video.owner?.fullName}
							canReorder={false}
							isShivering={false}
							isRemoving={isRemoving}
							onRemove={onRemove}
						/>
					</li>
				))}
			</ul>
		);
	}

	return (
		<>
			<div className="sr-only" aria-live="polite" aria-atomic="true">
				{announcement}
			</div>
			<Reorder.Group
				as="ul"
				axis="y"
				values={displayVideos}
				onReorder={handleGroupReorder}
				aria-label="Reorderable playlist videos"
				className="space-y-3"
			>
				{displayVideos.map((video, index) => (
					<SortablePlaylistVideoItem
						key={video._id}
						video={video}
						index={index}
						isDragging={draggingId === video._id}
						isShivering={isShivering}
						isRemoving={isRemoving}
						setHandleRef={setHandleRef}
						onHandlePointerDown={handleHandlePointerDown}
						onDragStart={handleDragStart}
						onDragEnd={handleDragEnd}
						onHandleKeyDown={handleKeyDown}
						onRemove={onRemove}
					/>
				))}
			</Reorder.Group>
		</>
	);
}
