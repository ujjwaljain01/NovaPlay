import { z } from 'zod';

export const PlaylistVideoStubOwnerSchema = z.object({
	_id: z.string(),
	fullName: z.string(),
});

export const PlaylistVideoStubSchema = z.object({
	_id: z.string(),
	title: z.string(),
	thumbnailKey: z.string().nullish(),
	thumbnailUrl: z.string().nullish(),
	duration: z.number().nullish().transform((v) => v ?? 0),
	owner: PlaylistVideoStubOwnerSchema.optional(),
});

export type PlaylistVideoStub = z.infer<typeof PlaylistVideoStubSchema>;

export const PlaylistVisibilitySchema = z.enum(['public', 'private']);

export type PlaylistVisibility = z.infer<typeof PlaylistVisibilitySchema>;

export const PlaylistSchema = z.object({
	_id: z.string(),
	name: z.string(),
	description: z.string(),
	owner: z.string().optional(),
	visibility: PlaylistVisibilitySchema.optional().default('private'),
	isSystem: z.boolean().optional().default(false),
	systemType: z.enum(['watch_later']).nullable().optional(),
	totalVideos: z.number().optional().default(0),
	thumbnailKey: z.string().nullable().optional(),
	thumbnailUrl: z.string().nullable().optional(),
	videos: z.array(z.string()).optional().default([]),
	createdAt: z.string().optional(),
	updatedAt: z.string().optional(),
});

export type Playlist = z.infer<typeof PlaylistSchema>;

export const PlaylistListSchema = z.array(PlaylistSchema);

export const PublicChannelPlaylistSchema = z.object({
	_id: z.string(),
	name: z.string(),
	description: z.string(),
	thumbnailKey: z.string().nullable().optional(),
	thumbnailUrl: z.string().nullable().optional(),
	videoCount: z.number(),
	updatedAt: z.string(),
	visibility: PlaylistVisibilitySchema.optional(),
	isSystem: z.boolean().optional(),
});

export type PublicChannelPlaylist = z.infer<
	typeof PublicChannelPlaylistSchema
>;

export const PublicChannelPlaylistListSchema = z.array(
	PublicChannelPlaylistSchema,
);

export const PlaylistDetailOwnerSchema = z.object({
	_id: z.string(),
	avatar: z.string().optional(),
	fullName: z.string(),
});

export const PlaylistDetailSchema = z.object({
	_id: z.string(),
	name: z.string(),
	description: z.string(),
	visibility: PlaylistVisibilitySchema.optional().default('private'),
	isSystem: z.boolean().optional().default(false),
	systemType: z.enum(['watch_later']).nullable().optional(),
	videos: z.array(PlaylistVideoStubSchema),
	owner: PlaylistDetailOwnerSchema.optional(),
	createdAt: z.string().optional(),
	updatedAt: z.string().optional(),
});

export type PlaylistDetail = z.infer<typeof PlaylistDetailSchema>;
