import { useNavigate } from 'react-router-dom';
import { PlusIcon } from '@phosphor-icons/react';

import { Button } from '@/components/ui/button';
import { ROUTES } from '@/routes/route-paths';

export function CreateButton() {
	const navigate = useNavigate();

	return (
		<Button
			type="button"
			variant="outline"
			className="gap-2 rounded-full border-primary text-primary hover:bg-primary hover:text-primary-foreground"
			onClick={() => navigate(ROUTES.CREATE)}
			title="Create"
		>
			<PlusIcon size={16} />
			<span>Create</span>
		</Button>
	);
}
