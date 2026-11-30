// src/routes/GuestRoute.tsx

import { Navigate, Outlet } from 'react-router-dom';

import { LogoLoader } from '@/components/common/LogoLoader';
import { useAuthStore } from '@/features/auth/auth.store';

import { ROUTES } from './route-paths';

export default function GuestRoute() {
	const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

	const isLoading = useAuthStore((state) => state.isLoading);

	if (isLoading) {
		return <LogoLoader size="lg" placement="screen" />;
	}

	if (isAuthenticated) {
		return <Navigate to={ROUTES.STUDIO} replace />;
	}

	return <Outlet />;
}
