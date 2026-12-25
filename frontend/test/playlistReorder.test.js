import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	applyOptimisticPlaylistOrder,
	buildPlaylistReorderAnnouncement,
	getPlaylistSaveChanges,
	haveSameVideoOrder,
	swapVideoAtOffset,
} from '../src/features/playlist/utils/playlist-reorder.utils.ts';

const sampleVideos = [
	{ _id: 'v1', title: 'First Video', thumbnail: 't1.jpg', duration: 60 },
	{ _id: 'v2', title: 'Second Video', thumbnail: 't2.jpg', duration: 120 },
	{ _id: 'v3', title: 'Third Video', thumbnail: 't3.jpg', duration: 180 },
];

const samplePlaylist = {
	_id: 'pl-1',
	name: 'Favorites',
	description: 'My playlist',
	isSystem: false,
	systemType: null,
	videos: sampleVideos,
	owner: { _id: 'user-1', fullName: 'Owner', avatar: 'a.jpg' },
};

test('haveSameVideoOrder detects unchanged vs changed video sequences', () => {
	assert.equal(haveSameVideoOrder(sampleVideos, [...sampleVideos]), true);
	assert.equal(
		haveSameVideoOrder(sampleVideos, [
			sampleVideos[1],
			sampleVideos[0],
			sampleVideos[2],
		]),
		false,
	);
	assert.equal(haveSameVideoOrder(sampleVideos, sampleVideos.slice(0, 2)), false);
});

test('swapVideoAtOffset moves items up/down and returns null at boundaries', () => {
	assert.equal(swapVideoAtOffset(sampleVideos, 0, -1), null);
	assert.equal(swapVideoAtOffset(sampleVideos, 2, 1), null);
	assert.equal(swapVideoAtOffset(sampleVideos, -1, 1), null);

	const movedDown = swapVideoAtOffset(sampleVideos, 0, 1);
	assert.deepEqual(
		movedDown?.map((v) => v._id),
		['v2', 'v1', 'v3'],
	);

	const movedUp = swapVideoAtOffset(sampleVideos, 2, -1);
	assert.deepEqual(
		movedUp?.map((v) => v._id),
		['v1', 'v3', 'v2'],
	);
});

test('applyOptimisticPlaylistOrder updates matching playlist cache and leaves others untouched', () => {
	const reordered = [sampleVideos[2], sampleVideos[0], sampleVideos[1]];
	const updated = applyOptimisticPlaylistOrder(
		samplePlaylist,
		'pl-1',
		reordered,
	);
	assert.deepEqual(
		updated?.videos.map((v) => v._id),
		['v3', 'v1', 'v2'],
	);

	const untouched = applyOptimisticPlaylistOrder(
		samplePlaylist,
		'other-playlist',
		reordered,
	);
	assert.equal(untouched, samplePlaylist);
	assert.equal(applyOptimisticPlaylistOrder(undefined, 'pl-1', reordered), undefined);
});

test('buildPlaylistReorderAnnouncement formats 1-based screen reader message', () => {
	assert.equal(
		buildPlaylistReorderAnnouncement('Second Video', 0, 3),
		'Moved Second Video to position 1 of 3',
	);
});

test('getPlaylistSaveChanges detects metadata-only, reorder-only, both, none, and system playlists', () => {
	const reordered = [sampleVideos[2], sampleVideos[0], sampleVideos[1]];

	assert.deepEqual(
		getPlaylistSaveChanges({
			initialName: 'Favorites',
			initialDescription: 'My playlist',
			draftName: ' Favorites ',
			draftDescription: 'My playlist ',
			initialVideos: sampleVideos,
			draftVideos: [...sampleVideos],
			isSystem: false,
		}),
		{
			metadataChanged: false,
			visibilityChanged: false,
			orderChanged: false,
			normalizedName: 'Favorites',
			normalizedDescription: 'My playlist',
		},
	);

	assert.deepEqual(
		getPlaylistSaveChanges({
			initialName: 'Favorites',
			initialDescription: 'My playlist',
			draftName: 'Favorites',
			draftDescription: 'My playlist',
			initialVideos: sampleVideos,
			draftVideos: reordered,
			isSystem: false,
		}),
		{
			metadataChanged: false,
			visibilityChanged: false,
			orderChanged: true,
			normalizedName: 'Favorites',
			normalizedDescription: 'My playlist',
		},
	);

	assert.deepEqual(
		getPlaylistSaveChanges({
			initialName: 'Favorites',
			initialDescription: 'My playlist',
			draftName: 'Updated Name',
			draftDescription: 'Updated Desc',
			initialVideos: sampleVideos,
			draftVideos: [...sampleVideos],
			isSystem: false,
		}),
		{
			metadataChanged: true,
			visibilityChanged: false,
			orderChanged: false,
			normalizedName: 'Updated Name',
			normalizedDescription: 'Updated Desc',
		},
	);

	assert.deepEqual(
		getPlaylistSaveChanges({
			initialName: 'Favorites',
			initialDescription: 'My playlist',
			initialVisibility: 'private',
			draftName: 'Favorites',
			draftDescription: 'My playlist',
			draftVisibility: 'public',
			initialVideos: sampleVideos,
			draftVideos: [...sampleVideos],
			isSystem: false,
		}),
		{
			metadataChanged: true,
			visibilityChanged: true,
			orderChanged: false,
			normalizedName: 'Favorites',
			normalizedDescription: 'My playlist',
		},
	);

	assert.deepEqual(
		getPlaylistSaveChanges({
			initialName: 'Watch Later',
			initialDescription: 'Saved videos',
			initialVisibility: 'private',
			draftName: 'Hacked',
			draftDescription: 'Hacked',
			draftVisibility: 'public',
			initialVideos: sampleVideos,
			draftVideos: reordered,
			isSystem: true,
		}),
		{
			metadataChanged: false,
			visibilityChanged: false,
			orderChanged: true,
			normalizedName: 'Hacked',
			normalizedDescription: 'Hacked',
		},
	);
});

test('PlaylistVideoRow preserves exact left-to-right element order, omits inline delete button, and keeps mobile handle ergonomics and shiver animation', () => {
	const rowSource = readFileSync(
		new URL(
			'../src/features/playlist/components/PlaylistVideoRow.tsx',
			import.meta.url,
		),
		'utf8',
	);

	const handleIdx = rowSource.indexOf('<DotsSixVerticalIcon');
	const thumbIdx = rowSource.indexOf('className="video-thumbnail');
	const metaIdx = rowSource.indexOf('className="min-w-0 flex-1"');

	assert.ok(handleIdx > -1 && thumbIdx > handleIdx);
	assert.ok(metaIdx > thumbIdx);
	assert.equal(rowSource.includes('<TrashIcon'), false);
	assert.match(rowSource, /min-h-11/);
	assert.match(rowSource, /min-w-11/);
	assert.match(rowSource, /touch-none/);
	assert.match(rowSource, /cursor-grab/);
	assert.match(rowSource, /active:cursor-grabbing/);
	assert.match(rowSource, /isShivering/);
	assert.match(rowSource, /useReducedMotion/);
	assert.match(rowSource, /rotate:/);
});

test('PlaylistVideoList gates handles on isEditing, activates shiver across rows on handle hold, and updates draft order', () => {
	const listSource = readFileSync(
		new URL(
			'../src/features/playlist/components/PlaylistVideoList.tsx',
			import.meta.url,
		),
		'utf8',
	);

	assert.match(listSource, /from 'motion\/react'/);
	assert.match(listSource, /dragListener=\{false\}/);
	assert.match(listSource, /useDragControls\(\)/);
	assert.match(listSource, /dragControls\.start\(event\)/);
	assert.match(listSource, /haveSameVideoOrder\(baseline, finalOrder\)/);
	assert.match(listSource, /isOwner && isEditing/);
	assert.match(listSource, /isPressingHandle/);
	assert.match(listSource, /isShivering=\{isShivering\}/);
	assert.match(listSource, /pointerup/);
	assert.match(listSource, /pointercancel/);
	assert.match(listSource, /onDraftReorder/);
	assert.match(listSource, /ArrowUp/);
	assert.match(listSource, /ArrowDown/);
});

test('Playlist drag-to-lift coordinates pressed/dragging elevation, sibling yield, settling z-index, and theme tokens', () => {
	const rowSource = readFileSync(
		new URL(
			'../src/features/playlist/components/PlaylistVideoRow.tsx',
			import.meta.url,
		),
		'utf8',
	);
	const listSource = readFileSync(
		new URL(
			'../src/features/playlist/components/PlaylistVideoList.tsx',
			import.meta.url,
		),
		'utf8',
	);
	const themesSource = readFileSync(
		new URL('../src/styles/themes.css', import.meta.url),
		'utf8',
	);
	const componentsSource = readFileSync(
		new URL('../src/styles/components.css', import.meta.url),
		'utf8',
	);

	assert.match(rowSource, /isPressed/);
	assert.match(rowSource, /isDragging/);
	assert.match(rowSource, /isAnyDragging/);
	assert.match(rowSource, /scale:\s*1\.024/);
	assert.match(rowSource, /scale:\s*1\.012/);
	assert.match(rowSource, /data-pressed=/);
	assert.match(rowSource, /data-dragging=/);
	assert.match(rowSource, /playlist-row-lift/);
	assert.match(rowSource, /willChange:/);
	assert.match(rowSource, /isShivering && !isLifted && !shouldReduceMotion/);

	assert.match(listSource, /pressedId/);
	assert.match(listSource, /settlingId/);
	assert.match(listSource, /isAnyDragging/);
	assert.match(listSource, /z-20/);
	assert.match(listSource, /z-10/);
	assert.match(listSource, /LAYOUT_SPRING/);

	assert.equal(
		themesSource.match(/--playlist-press-shadow:/g)?.length ?? 0,
		3,
	);
	assert.equal(
		themesSource.match(/--playlist-drag-shadow:/g)?.length ?? 0,
		3,
	);
	assert.match(componentsSource, /\.playlist-row-lift\[data-pressed='true'\]/);
	assert.match(componentsSource, /\.playlist-row-lift\[data-dragging='true'\]/);
	assert.match(componentsSource, /var\(--popover\)/);
	assert.match(componentsSource, /border-color:\s*transparent/);
});

test('PlaylistCard omits edit action and PlaylistDetailPage coordinates Edit-to-Save metadata and reorder commits', () => {
	const cardSource = readFileSync(
		new URL(
			'../src/features/playlist/components/PlaylistCard.tsx',
			import.meta.url,
		),
		'utf8',
	);
	assert.equal(cardSource.includes('onEdit'), false);
	assert.equal(cardSource.includes('PencilSimpleIcon'), false);

	const detailSource = readFileSync(
		new URL('../src/pages/PlaylistDetailPage.tsx', import.meta.url),
		'utf8',
	);
	assert.match(detailSource, /getPlaylistSaveChanges/);
	assert.match(detailSource, /playlistFormSchema/);
	assert.match(detailSource, /updatePlaylistMutation/);
	assert.match(detailSource, /reorderVideosMutation/);
	assert.match(detailSource, /<span>Edit<\/span>/);
	assert.match(detailSource, /'Save'/);
});
