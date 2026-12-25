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
import { PencilSimpleIcon, TrashIcon } from '@/components/icons';
import { SwipeActionRow, type SwipeActionItem } from '@/components/motion';
import type { PlaylistVideoStub } from '../types/playlist.schemas';
import {
	buildPlaylistReorderAnnouncement,
	haveSameVideoOrder,
	swapVideoAtOffset,
} from '../utils/playlist-reorder.utils';
import { PlaylistVideoRow } from './PlaylistVideoRow';

const LAYOUT_SPRING = {
	type: 'spring' as const,
	stiffness: 460,
	damping: 36,
	mass: 0.7,
};

const SETTLE_Z_INDEX_MS = 300;

interface SortablePlaylistVideoItemProps {
	video: PlaylistVideoStub;
	index: number;
	isPressed: boolean;
	isDragging: boolean;
	isSettling: boolean;
	isAnyDragging: boolean;
	isShivering: boolean;
	isRemoving: boolean;
	swipeOpen: boolean;
	playPeekHint?: boolean;
	onPeekComplete?: () => void;
	onSwipeOpenChange: (open: boolean) => void;
	setHandleRef: (videoId: string, node: HTMLButtonElement | null) => void;
	onHandlePointerDown: (videoId: string) => void;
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
	isPressed,
	isDragging,
	isSettling,
	isAnyDragging,
	isShivering,
	isRemoving,
	swipeOpen,
	playPeekHint = false,
	onPeekComplete,
	onSwipeOpenChange,
	setHandleRef,
	onHandlePointerDown,
	onDragStart,
	onDragEnd,
	onHandleKeyDown,
	onRemove,
}: SortablePlaylistVideoItemProps) {
	const dragControls = useDragControls();
	const shouldReduceMotion = useReducedMotion();
	const isLifted = isDragging || isPressed;

	const swipeActions: SwipeActionItem[] = onRemove
		? [
				{
					id: 'remove',
					label: 'Remove',
					icon: <TrashIcon size={18} />,
					variant: 'destructive',
					disabled: isRemoving,
					ariaLabel: `Remove ${video.title} from playlist`,
					onClick: () => onRemove(video._id),
				},
			]
		: [];

	const row = (
		<PlaylistVideoRow
			_id={video._id}
			title={video.title}
			thumbnailUrl={video.thumbnailUrl}
			duration={video.duration}
			ownerName={video.owner?.fullName}
			canReorder
			isPressed={isPressed}
			isDragging={isDragging}
			isAnyDragging={isAnyDragging}
			isShivering={isShivering}
			dragHandleRef={(node) => setHandleRef(video._id, node)}
			onDragHandlePointerDown={(event) => {
				onHandlePointerDown(video._id);
				dragControls.start(event);
			}}
			onDragHandleKeyDown={(event) => onHandleKeyDown(event, video._id, index)}
		/>
	);

	return (
		<Reorder.Item
			as="li"
			value={video}
			dragListener={false}
			dragControls={dragControls}
			onDragStart={() => onDragStart(video._id)}
			onDragEnd={onDragEnd}
			transition={
				shouldReduceMotion
					? { duration: 0 }
					: { layout: LAYOUT_SPRING }
			}
			className={
				isDragging
					? 'relative z-20 list-none'
					: isPressed || isSettling
						? 'relative z-10 list-none'
						: 'relative list-none'
			}
		>
			{swipeActions.length > 0 ? (
				<SwipeActionRow
					actions={swipeActions}
					isOpen={swipeOpen}
					onOpenChange={onSwipeOpenChange}
					playPeekHint={playPeekHint}
					onPeekComplete={onPeekComplete}
					disabled={isLifted || isAnyDragging}
					actionsAriaLabel={`Actions for ${video.title}`}
				>
					{row}
				</SwipeActionRow>
			) : (
				row
			)}
		</Reorder.Item>
	);
}

export interface PlaylistVideoListProps {
	videos: PlaylistVideoStub[];
	isOwner: boolean;
	isEditing?: boolean;
	isRemoving?: boolean;
	onStartEdit?: () => void;
	onDraftReorder: (videos: PlaylistVideoStub[]) => void;
	onRemove?: (videoId: string) => void;
}

export function PlaylistVideoList({
	videos,
	isOwner,
	isEditing = false,
	isRemoving = false,
	onStartEdit,
	onDraftReorder,
	onRemove,
}: PlaylistVideoListProps) {
	const shouldReduceMotion = useReducedMotion();
	const [dragDraftVideos, setDragDraftVideos] = useState<
		PlaylistVideoStub[] | null
	>(null);
	const [pressedId, setPressedId] = useState<string | null>(null);
	const [draggingId, setDraggingId] = useState<string | null>(null);
	const [settlingId, setSettlingId] = useState<string | null>(null);
	const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
	const [peekConsumed, setPeekConsumed] = useState(false);
	const [isPressingHandle, setIsPressingHandle] = useState(false);
	const [announcement, setAnnouncement] = useState('');

	const dragStartVideosRef = useRef<PlaylistVideoStub[] | null>(null);
	const orderedDraftRef = useRef<PlaylistVideoStub[] | null>(null);
	const settleTimerRef = useRef<number | null>(null);
	const handleRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());

	const canEditOrder = isOwner && isEditing;
	const displayVideos = canEditOrder ? (dragDraftVideos ?? videos) : videos;
	const isShivering = canEditOrder && isPressingHandle && !shouldReduceMotion;
	const isAnyDragging = draggingId !== null;

	useEffect(() => {
		return () => {
			if (settleTimerRef.current !== null) {
				window.clearTimeout(settleTimerRef.current);
				settleTimerRef.current = null;
			}
		};
	}, []);

	useEffect(() => {
		if (!isPressingHandle) return;

		const clearPress = () => {
			setIsPressingHandle(false);
			setPressedId(null);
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

	const clearSettleTimer = () => {
		if (settleTimerRef.current !== null) {
			window.clearTimeout(settleTimerRef.current);
			settleTimerRef.current = null;
		}
	};

	const handleHandlePointerDown = (videoId: string) => {
		clearSettleTimer();
		setSettlingId(null);
		setOpenSwipeId(null);
		setPeekConsumed(true);
		setPressedId(videoId);
		setIsPressingHandle(true);
	};

	const handleDragStart = (videoId: string) => {
		clearSettleTimer();
		setSettlingId(null);
		setOpenSwipeId(null);
		setPeekConsumed(true);
		setPressedId(videoId);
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
		const endedId = draggingId;

		setDraggingId(null);
		setPressedId(null);
		setIsPressingHandle(false);
		setDragDraftVideos(null);
		dragStartVideosRef.current = null;
		orderedDraftRef.current = null;

		if (endedId && !shouldReduceMotion) {
			clearSettleTimer();
			setSettlingId(endedId);
			settleTimerRef.current = window.setTimeout(() => {
				setSettlingId(null);
				settleTimerRef.current = null;
			}, SETTLE_Z_INDEX_MS);
		}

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
		const canSwipeToEdit = isOwner && Boolean(onStartEdit);

		return (
			<div className="space-y-2.5">
				{canSwipeToEdit && videos.length > 0 ? (
					<p className="text-xs text-[var(--muted-foreground)]">
						Swipe left on a video for actions.
					</p>
				) : null}
				<ul className="space-y-3" aria-label="Playlist videos">
					{videos.map((video, index) => {
						const row = (
							<PlaylistVideoRow
								_id={video._id}
								title={video.title}
								thumbnailUrl={video.thumbnailUrl}
								duration={video.duration}
								ownerName={video.owner?.fullName}
								canReorder={false}
								isShivering={false}
							/>
						);

						return (
							<li key={video._id} className="list-none">
								{canSwipeToEdit && onStartEdit ? (
									<SwipeActionRow
										actions={[
											{
												id: 'edit',
												label: 'Edit',
												icon: <PencilSimpleIcon size={18} />,
												variant: 'primary',
												ariaLabel: `Edit playlist to reorder or remove ${video.title}`,
												onClick: onStartEdit,
											},
										]}
										isOpen={openSwipeId === video._id}
										onOpenChange={(open) => {
											if (open) setPeekConsumed(true);
											setOpenSwipeId((current) =>
												open
													? video._id
													: current === video._id
														? null
														: current,
											);
										}}
										playPeekHint={index === 0 && !peekConsumed}
										onPeekComplete={() => setPeekConsumed(true)}
										actionsAriaLabel={`Actions for ${video.title}`}
									>
										{row}
									</SwipeActionRow>
								) : (
									row
								)}
							</li>
						);
					})}
				</ul>
			</div>
		);
	}

	return (
		<div className="space-y-2.5">
			<div className="sr-only" aria-live="polite" aria-atomic="true">
				{announcement}
			</div>
			{displayVideos.length > 0 ? (
				<p className="text-xs text-[var(--muted-foreground)]">
					{onRemove
						? 'Drag handle to reorder · Swipe left on a video to remove.'
						: 'Drag handle to reorder videos.'}
				</p>
			) : null}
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
						isPressed={pressedId === video._id}
						isDragging={draggingId === video._id}
						isSettling={settlingId === video._id}
						isAnyDragging={isAnyDragging}
						isShivering={isShivering}
						isRemoving={isRemoving}
						swipeOpen={openSwipeId === video._id}
						playPeekHint={index === 0 && !peekConsumed && Boolean(onRemove)}
						onPeekComplete={() => setPeekConsumed(true)}
						onSwipeOpenChange={(open) => {
							if (open) setPeekConsumed(true);
							setOpenSwipeId((current) =>
								open ? video._id : current === video._id ? null : current,
							);
						}}
						setHandleRef={setHandleRef}
						onHandlePointerDown={handleHandlePointerDown}
						onDragStart={handleDragStart}
						onDragEnd={handleDragEnd}
						onHandleKeyDown={handleKeyDown}
						onRemove={onRemove}
					/>
				))}
			</Reorder.Group>
		</div>
	);
}
