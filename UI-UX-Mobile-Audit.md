# NovaPlay UI/UX and Mobile Web Audit

## Audit Snapshot

- **Repository snapshot audited:** commit 27c3c3a, including the committed navbar-search refactor.
- **Search change status in that snapshot:** all tasks in openspec/changes/archive/2026-12-02-unify-navbar-search/tasks.md were checked complete.
- **Audit method:** source review of routes, UI components, query hooks, forms, theme/styles, and related API routes. No app runtime, rendered viewport, device gesture, or contrast-ratio validation was performed.
- **Worktree status:** application source was clean when this report was created; this Markdown report is the only new file.
- **Implementation status:** this document records recommendations only. No application code was changed.

## 1. Architecture & UX Summary

NovaPlay is a React 19 and Vite SPA backed by an Express API. The frontend uses lazy-loaded React Router routes, feature-oriented TanStack Query hooks, Zustand stores, Base UI components, Tailwind CSS v4 theme tokens, Sonner toasts, Motion, and the React Compiler plugin. The dependency set matches the requested stack; no Radix primitives were found.

The product already supports a broad set of workflows: public video and Tweet discovery, playback and threaded discussion, channel profiles, search and Explore, playlist management, authentication, creator uploads, and Studio. Several foundations are working well:

- The navbar search work is complete in the audited snapshot, including debounce, abort handling, keyboard navigation, outside-dismiss behavior, grouped suggestions, and URL synchronization. Category/date filters intentionally remain on the full Search page rather than the compact navbar dropdown.
- Home, Watch, search, Explore, and Tweet surfaces include useful loading skeletons; Watch has a dedicated player skeleton.
- Global error boundaries, reusable empty states, a global Sonner toaster, shared theme tokens, and reduced-motion handling in several components are present.
- Existing optimistic updates cover some actions such as video likes, subscriptions, playlist toggles/removals, and Studio deletes.
- Vidstack is scoped to the Watch experience, while feed cards use static thumbnails.

The highest-friction gaps are public channel playlist access, incomplete password recovery and post-login navigation, nonfunctional Watch controls, and inconsistent recovery affordances on errors. Mobile has responsive grids and a sidebar drawer, but lacks a bottom navigation pattern and safe-area setup; several compact controls are below the requested 44 by 44 CSS-pixel target. The installed Geist Variable font and next-themes package are not used by the current styling/provider implementation. Recharts is installed but not used.

## 2. Prioritized Audit Table

### High Impact

| Screen / Component | Category | Action Type | What to Change / Build | Recommended Workflow |
|---|---|---|---|---|
| Public channel playlists — [ChannelPage.tsx](frontend/src/pages/ChannelPage.tsx), [playlist.routes.js](backend/src/routes/playlist.routes.js), [playlist.model.js](backend/src/models/playlist.model.js) | Guest access, data privacy | Modify Existing | The public channel Playlists tab calls a route protected by verifyJWT. Define playlist visibility before opening access: the model has no public/private field, and the current user-playlist query returns every playlist owned by that user. Add an explicit visibility contract and a guest-safe response that filters private and system playlists such as Watch Later. Give loading, empty, and error states clear next steps. | **Both** — OpenSpec for visibility and API behavior, then Impeccable for the tab states and copy. |
| Login and protected-route return — [LoginForm.tsx](frontend/src/components/auth/login/LoginForm.tsx), [route-config.tsx](frontend/src/routes/route-config.tsx), [ProtectedRoute.tsx](frontend/src/routes/ProtectedRoute.tsx) | Authentication, navigation | Create New | Login links to /forgot-password, but there is no recovery route or API flow. Protected routes discard the intended destination, and successful login always navigates to Studio. Build password recovery and preserve the original destination through sign-in. | **OpenSpec** — specify routes, API behavior, and redirect rules. |
| Watch action bar — [VideoInfoBar.tsx](frontend/src/features/videos/components/watch/VideoInfoBar.tsx), [VideoMenu.tsx](frontend/src/features/videos/components/watch/VideoMenu.tsx) | Functionality, accessibility, mobile | Modify Existing | Dislike changes local state only; the mobile ellipsis has no action or accessible name; sharing assumes clipboard access succeeds. Connect or remove unsupported actions, give overflow a real menu, add accessible labels, and reuse the Web Share plus clipboard fallback approach already present in VideoMenu. | **Both** — OpenSpec for behavior and state, then Impeccable to harden and adapt the controls. |

### Medium Impact

| Screen / Component | Category | Action Type | What to Change / Build | Recommended Workflow |
|---|---|---|---|---|
| Home trending section — [HomeFeed.tsx](frontend/src/components/home/feed/HomeFeed.tsx), [route-config.tsx](frontend/src/routes/route-config.tsx) | Navigation | Modify Existing | The Trending “View all” link points to /trending, which is not a route and resolves to Not Found. Point it to /explore/trending and check other section destinations against the route table. | **OpenSpec** |
| Feed and library loading/error states — [HomeFeed.tsx](frontend/src/components/home/feed/HomeFeed.tsx), [VideosPage.tsx](frontend/src/pages/VideosPage.tsx), [HistoryPage.tsx](frontend/src/pages/HistoryPage.tsx), [LoadingTransition.tsx](frontend/src/components/common/LoadingTransition.tsx) | Feedback, recovery, perceived performance | Modify Existing | Home has section skeletons, but its recovery action reloads the whole page. Videos, Tweets, History, and several playlist/channel views show errors without a query refetch action; some loading paths use a generic loader. Add local retry actions and content-shaped skeletons. Keep the existing Watch player skeleton pattern. | **Both** |
| Auth and comment forms — [RegisterForm.tsx](frontend/src/components/auth/register/RegisterForm.tsx), [LoginForm.tsx](frontend/src/components/auth/login/LoginForm.tsx), [CommentInput.tsx](frontend/src/features/comments/components/CommentInput.tsx) | Forms, mobile input, accessibility | Modify Existing | Registration explicitly validates on change, while login uses RHF’s default submit timing. Use a touched/blur-first validation policy, then revalidate on change after an error. Add explicit autocomplete values and relevant inputMode and enterKeyHint attributes. Give the comment textarea an accessible label rather than relying on its placeholder. | **Both** |
| Mobile app shell — [AppLayout.tsx](frontend/src/layouts/AppLayout.tsx), [MobileSidebar.tsx](frontend/src/components/navigation/sidebar/MobileSidebar.tsx), [index.html](frontend/index.html) | Mobile ergonomics, safe areas | Create New | Mobile has a side drawer but no bottom-navigation pattern. Consider thumb-zone navigation for frequent destinations, add viewport-fit and safe-area inset support for fixed UI, and use responsive bottom sheets for secondary menus and filters where appropriate. Bring compact icon controls toward the requested 44 by 44 CSS-pixel target. | **Impeccable** |
| Route return and scroll behavior — [AppRouter.tsx](frontend/src/routes/AppRouter.tsx), [route-config.tsx](frontend/src/routes/route-config.tsx) | Navigation, speed | Modify Existing | No ScrollRestoration or query prefetch calls were found. Preserve list scroll when returning from detail pages, and prefetch likely destinations such as Watch or channel detail on link hover or focus where it improves perceived speed. | **OpenSpec** |
| Mutations, drafts, and connectivity — [useAddComment.ts](frontend/src/features/comments/hooks/useAddComment.ts), [useSaveToWatchLater.ts](frontend/src/features/playlist/hooks/useSaveToWatchLater.ts), [QueryProvider.tsx](frontend/src/providers/QueryProvider.tsx) | State, offline resilience | Modify Existing | Likes, subscriptions, and some playlist and delete actions already update optimistically with rollback. Comment creation and Watch Later do not. Add optimistic behavior where it is safe, with rollback; consider Sonner Undo for reversible deletes. Query settings use a five-minute staleTime and refetch on reconnect, but there is no offline indicator or persisted draft recovery for longer creator and composer flows. | **OpenSpec** |
| Typography and theme provider — [globals.css](frontend/src/styles/globals.css), [ThemeProvider.tsx](frontend/src/providers/ThemeProvider.tsx), [themes.css](frontend/src/styles/themes.css) | Typography, theming | Modify Existing | Geist Variable is installed but unused; Inter and Geist Mono are loaded from Google Fonts. next-themes is installed while the app currently applies themes through a custom Zustand provider. Align font loading and theme ownership with the requested stack, preserve Light, Dark, and Night parity, and verify contrast in rendered states. | **Impeccable** |

### Low Impact

| Screen / Component | Category | Action Type | What to Change / Build | Recommended Workflow |
|---|---|---|---|---|
| Creator Studio analytics — [StudioStatsGrid.tsx](frontend/src/features/studio/components/StudioStatsGrid.tsx) | Data visualization, responsive layout | Create New | Recharts is installed but unused; Studio currently shows aggregate KPI cards. If creators need trends over time, define a time-series API contract first, then add responsive charts with container skeletons and theme-aware tokens. | **Both** |
| Motion and touch feedback — [RegisterForm.tsx](frontend/src/components/auth/register/RegisterForm.tsx), [globals.css](frontend/src/styles/globals.css) | Motion, touch | Modify Existing | Reduced-motion handling exists in several components, but there is no global MotionConfig; registration step transitions have motion variants. Review these transitions for reduced-motion support. No vibration or swipe/pull-to-refresh pattern was found. Add gesture or haptic feedback only where it has a clear, reversible use case. | **Impeccable** |

## 3. Suggested Execution Order

1. **Define public channel playlist access and visibility**
   - OpenSpec: /openspec-propose "Public channel playlist visibility and guest access"
   - Impeccable: $impeccable harden frontend/src/pages/ChannelPage.tsx
   - Start by specifying which playlists guests can see; do not expose all owner playlists by removing authentication from the existing route.

2. **Add password recovery and preserve return destinations**
   - OpenSpec: /openspec-propose "Password recovery and protected-route return destinations"
   - Impeccable: $impeccable clarify frontend/src/components/auth/login/LoginForm.tsx

3. **Fix Watch reactions, sharing, and overflow actions**
   - OpenSpec: /openspec-propose "Functional and accessible Watch reaction, share, and overflow controls"
   - Impeccable: $impeccable harden frontend/src/features/videos/components/watch/VideoInfoBar.tsx
   - Impeccable: $impeccable adapt frontend/src/features/videos/components/watch/VideoInfoBar.tsx

4. **Set a mobile navigation and safe-area baseline**
   - OpenSpec: /openspec-propose "Mobile navigation, safe areas, and touch-target baseline"
   - Impeccable: $impeccable adapt frontend/src/layouts/AppLayout.tsx

5. **Improve recovery and loading states across feeds and libraries**
   - OpenSpec: /openspec-propose "Add retryable feed and library errors with layout-matched loading states"
   - Impeccable: $impeccable harden frontend/src/components/home/feed/HomeFeed.tsx

After approved fixes, use $impeccable polish frontend for a final UI pass.
