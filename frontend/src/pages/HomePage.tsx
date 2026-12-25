import { FeedFilters } from '@/components/home/filters';
import { HomeFeed } from '@/components/home/feed/HomeFeed';
import { RubberBandGridContainer } from '@/components/motion';
import { feedFilters, getServerFeedFilter } from '@/data/feed-filters';
import { useSearchParams } from 'react-router-dom';

export default function HomePage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const requestedFilter = searchParams.get('filter');
	const selected = feedFilters.find((filter) => filter.id === requestedFilter)?.id ?? 'all';
	const serverFilter = getServerFeedFilter(selected) ?? 'all';
	const onSelect = (id: (typeof feedFilters)[number]['id']) => {
		const nextParams = new URLSearchParams(searchParams);
		if (id === 'all') nextParams.delete('filter');
		else nextParams.set('filter', id);
		setSearchParams(nextParams, { replace: false });
	};
	const resetToAll = () => onSelect('all');

	return (
		<div className="mx-auto max-w-[1440px] space-y-7 px-6 pt-0 pb-6 xl:px-8">
			<FeedFilters selected={selected} onSelect={onSelect} />
			<RubberBandGridContainer>
				<HomeFeed filter={serverFilter} onReset={resetToAll} />
			</RubberBandGridContainer>
		</div>
	);
}
