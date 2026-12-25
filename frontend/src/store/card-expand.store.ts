import { create } from 'zustand';

export interface CardExpandRect {
	top: number;
	left: number;
	width: number;
	height: number;
	borderRadius: number;
}

export type CardExpandKind = 'video' | 'tweet';

export interface VideoExpandSnapshot {
	thumbnailUrl: string;
	title: string;
	duration: number;
}

export interface TweetExpandSnapshot {
	fullName: string;
	username: string;
	avatarUrl: string;
	initials: string;
	content: string;
	createdAt: string;
	likesCount: number;
	commentsCount: number;
	isLiked: boolean;
}

export type CardExpandPhase = 'captured' | 'expanding' | 'settling';

export interface ActiveCardExpand {
	token: number;
	kind: CardExpandKind;
	id: string;
	targetPath: string;
	sourceRect: CardExpandRect;
	targetRect: CardExpandRect | null;
	phase: CardExpandPhase;
	video?: VideoExpandSnapshot;
	tweet?: TweetExpandSnapshot;
}

export interface StartCardExpandInput {
	kind: CardExpandKind;
	id: string;
	targetPath: string;
	sourceRect: CardExpandRect;
	video?: VideoExpandSnapshot;
	tweet?: TweetExpandSnapshot;
}

interface CardExpandStoreState {
	active: ActiveCardExpand | null;
	nextToken: number;
	startExpand: (input: StartCardExpandInput) => void;
	setTargetRect: (kind: CardExpandKind, id: string, rect: CardExpandRect) => void;
	beginSettling: (token: number) => void;
	clearExpand: (token?: number) => void;
}

export function prefersReducedMotion(): boolean {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
		return false;
	}
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function measureElementRect(el: Element, defaultRadius = 4): CardExpandRect {
	const rect = el.getBoundingClientRect();
	let borderRadius = defaultRadius;
	if (typeof window !== 'undefined') {
		const parsed = Number.parseFloat(window.getComputedStyle(el).borderTopLeftRadius);
		if (Number.isFinite(parsed) && parsed >= 0) {
			borderRadius = parsed;
		}
	}
	return {
		top: rect.top,
		left: rect.left,
		width: Math.max(1, rect.width),
		height: Math.max(1, rect.height),
		borderRadius,
	};
}

export function isPlainPrimaryNavigationEvent(event: {
	button?: number;
	metaKey?: boolean;
	ctrlKey?: boolean;
	shiftKey?: boolean;
	altKey?: boolean;
}): boolean {
	if (event.button !== undefined && event.button !== 0) return false;
	return !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export const useCardExpandStore = create<CardExpandStoreState>((set, get) => ({
	active: null,
	nextToken: 1,

	startExpand: (input) => {
		if (prefersReducedMotion()) {
			set({ active: null });
			return;
		}
		if (input.sourceRect.width < 8 || input.sourceRect.height < 8) {
			set({ active: null });
			return;
		}
		const token = get().nextToken;
		set({
			nextToken: token + 1,
			active: {
				token,
				kind: input.kind,
				id: input.id,
				targetPath: input.targetPath,
				sourceRect: input.sourceRect,
				targetRect: null,
				phase: 'captured',
				video: input.video,
				tweet: input.tweet,
			},
		});
	},

	setTargetRect: (kind, id, rect) => {
		const current = get().active;
		if (!current || current.kind !== kind || current.id !== id) return;
		if (current.phase !== 'captured') return;
		if (rect.width < 8 || rect.height < 8) return;
		set({
			active: {
				...current,
				targetRect: rect,
				phase: 'expanding',
			},
		});
	},

	beginSettling: (token) => {
		const current = get().active;
		if (!current || current.token !== token) return;
		if (current.phase === 'settling') return;
		set({
			active: {
				...current,
				phase: 'settling',
			},
		});
	},

	clearExpand: (token) => {
		const current = get().active;
		if (!current) return;
		if (token !== undefined && current.token !== token) return;
		set({ active: null });
	},
}));
