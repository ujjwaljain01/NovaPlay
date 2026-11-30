// src/routes/AppRouter.tsx

import { Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { LogoLoader } from '@/components/common/LogoLoader';

import { routes } from './route-config';

const router = createBrowserRouter(routes);

export default function AppRouter() {
	return (
		<Suspense fallback={<LogoLoader size="lg" placement="screen" />}>
			<RouterProvider router={router} />
		</Suspense>
	);
}
