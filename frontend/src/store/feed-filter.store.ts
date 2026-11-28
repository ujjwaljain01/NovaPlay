import { create } from 'zustand';
import type { FeedFilterId } from '@/data/feed-filters';

interface FeedFilterState {
	selected: FeedFilterId;
	setSelected: (id: FeedFilterId) => void;
	reset: () => void;
}

export const useFeedFilterStore = create<FeedFilterState>()((set) => ({
	selected: 'all',
	setSelected: (selected) => set({ selected }),
	reset: () => set({ selected: 'all' }),
}));
