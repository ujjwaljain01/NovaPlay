import { DotsThreeVerticalIcon } from '@/components/icons';

import { Button } from '@/components/ui/button';

export function VideoMenu() {
	return (
		<Button
			size="icon"
			variant="ghost"
			className="h-8 w-8 shrink-0 rounded-[3px]"
		>
			<DotsThreeVerticalIcon size={18} />
		</Button>
	);
}
