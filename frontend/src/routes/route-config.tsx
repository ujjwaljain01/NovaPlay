import type { RouteObject } from 'react-router-dom';
import { Navigate } from 'react-router-dom';

import { LogoLoader } from '@/components/common/LogoLoader';
import AppLayout from '@/layouts/AppLayout';

import GuestRoute from './GuestRoute';
import ProtectedRoute from './ProtectedRoute';
import { ROUTES } from './route-paths';
import { routeLoaders } from './route-prefetch';
import { RootRouteShell } from './ScrollManager';

function toLazyComponent(loader: () => Promise<{ default: React.ComponentType }>) {
	return async () => {
		const module = await loader();
		return { Component: module.default };
	};
}

export const routes: RouteObject[] = [
	{
		element: <RootRouteShell />,
		hydrateFallbackElement: <LogoLoader size="lg" placement="screen" />,
		children: [
			// -----------------------
			// Public Routes
			// -----------------------
			{
				element: <AppLayout />,
				children: [
					{
						path: ROUTES.HOME,
						lazy: toLazyComponent(routeLoaders.home),
					},
					{
						path: ROUTES.VIDEOS,
						lazy: toLazyComponent(routeLoaders.videos),
					},
					{
						path: ROUTES.TWEETS,
						lazy: toLazyComponent(routeLoaders.tweets),
					},
					{
						path: ROUTES.SUBSCRIPTIONS,
						lazy: toLazyComponent(routeLoaders.subscriptions),
					},
					{
						path: ROUTES.WATCH,
						lazy: toLazyComponent(routeLoaders.watch),
					},
					{
						path: ROUTES.TWEET_WATCH,
						lazy: toLazyComponent(routeLoaders.tweetWatch),
					},
					{
						path: ROUTES.CHANNEL,
						lazy: toLazyComponent(routeLoaders.channel),
					},
					{
						path: ROUTES.SEARCH,
						lazy: toLazyComponent(routeLoaders.search),
					},
					{
						path: ROUTES.EXPLORE,
						lazy: toLazyComponent(routeLoaders.explore),
					},
					{
						path: ROUTES.SETTINGS,
						lazy: toLazyComponent(routeLoaders.settings),
					},
					{
						path: ROUTES.HELP,
						lazy: toLazyComponent(routeLoaders.help),
					},
					{
						path: ROUTES.HANDLE_CHANNEL,
						lazy: toLazyComponent(routeLoaders.handleChannel),
					},
				],
			},

			// -----------------------
			// Protected Routes
			// -----------------------
			{
				element: <ProtectedRoute />,
				children: [
					{
						element: <AppLayout />,
						children: [
							{
								path: ROUTES.CREATE,
								element: <Navigate to={ROUTES.CREATE_VIDEO} replace />,
							},
							{
								path: ROUTES.CREATE_VIDEO,
								lazy: async () => {
									const module = await routeLoaders.create();
									const Component = module.default;
									return { Component: () => <Component mode="video" /> };
								},
							},
							{
								path: ROUTES.CREATE_TWEET,
								lazy: async () => {
									const module = await routeLoaders.create();
									const Component = module.default;
									return { Component: () => <Component mode="tweet" /> };
								},
							},
							{
								path: ROUTES.HISTORY,
								lazy: toLazyComponent(routeLoaders.history),
							},
							{
								path: ROUTES.PLAYLISTS,
								lazy: toLazyComponent(routeLoaders.playlists),
							},
							{
								path: ROUTES.WATCH_LATER,
								lazy: toLazyComponent(routeLoaders.watchLater),
							},
							{
								path: ROUTES.WATCH_LATER_ALIAS,
								lazy: toLazyComponent(routeLoaders.watchLater),
							},
							{
								path: ROUTES.PLAYLIST_DETAIL,
								lazy: toLazyComponent(routeLoaders.playlistDetail),
							},
							{
								path: ROUTES.LIKED,
								lazy: toLazyComponent(routeLoaders.liked),
							},
							{
								path: ROUTES.LIKED_ALIAS,
								lazy: toLazyComponent(routeLoaders.liked),
							},
							{
								path: ROUTES.STUDIO,
								lazy: toLazyComponent(routeLoaders.studio),
							},
							{
								path: ROUTES.STUDIO_VIDEO_EDIT,
								lazy: toLazyComponent(routeLoaders.studioVideoEdit),
							},
							{
								path: ROUTES.MANAGE_ACCOUNT,
								lazy: toLazyComponent(routeLoaders.manageAccount),
							},
						],
					},
				],
			},

			// -----------------------
			// Guest Routes
			// -----------------------
			{
				element: <GuestRoute />,
				children: [
					{
						path: ROUTES.LOGIN,
						lazy: toLazyComponent(routeLoaders.login),
					},
					{
						path: ROUTES.REGISTER,
						lazy: toLazyComponent(routeLoaders.register),
					},
				],
			},

			{
				path: ROUTES.NOT_FOUND,
				lazy: toLazyComponent(routeLoaders.notFound),
			},
		],
	},
];
