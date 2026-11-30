import { useNavigate } from 'react-router-dom';
import { PlusIcon } from '@/components/icons';

import { Button } from '@/components/ui/button';
import { ROUTES } from '@/routes/route-paths';

export function CreateButton() {
	const navigate = useNavigate();

	return (
		<Button
			type="button"
			variant="outline"
			className="gap-2 rounded-[3px] border-border text-foreground hover:bg-accent hover:text-foreground"
			onClick={() => navigate(ROUTES.CREATE)}
			title="Create"
		>
			<PlusIcon size={20} />
			<span>Create</span>
		</Button>
	);
}
