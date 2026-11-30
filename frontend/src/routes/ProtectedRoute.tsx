import { Navigate, Outlet } from 'react-router-dom';

import { LogoLoader } from '@/components/common/LogoLoader';
import { useAuthStore } from '@/features/auth/auth.store';

import { ROUTES } from './route-paths';

export default function ProtectedRoute() {
	const { isAuthenticated, isLoading } = useAuthStore();

	if (isLoading) {
		return <LogoLoader size="lg" placement="screen" />;
	}

	if (!isAuthenticated) {
		return <Navigate to={ROUTES.LOGIN} replace />;
	}

	return <Outlet />;
}
