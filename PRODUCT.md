# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** Independent creators and their engaged communities.
  - **Creators** publish long-form videos, share written community updates (Tweets), organize playlists, and manage content and channel metrics in Studio.
  - **Viewers & community members** discover videos and Tweets, watch playback, subscribe to channels, curate playlists and Watch Later lists, and participate in threaded comment discussions.
  - **Unauthenticated guests** browse public feeds, watch videos, read Tweet threads, view channel profiles, explore categories, and search without signing in.

## Product Purpose

NovaPlay is a full-stack video-sharing and community platform that unifies video publishing and playback with short written posts and threaded conversations. Success means creators can publish and manage videos and community updates smoothly, while viewers can discover, watch, and discuss content in an open, accessible web experience.

## Positioning

- **Video + written conversation together:** Instead of competing with vertical short-form video feeds ("Tweets instead of Shorts"), NovaPlay pairs full video publishing and playback with short creator Tweets and 1-level threaded replies (`@username` mentions, edit indicators, optimistic likes) so creators and communities hold ongoing written conversations alongside video.

## Operating Context

- **Architecture:** Two-app monorepo with a React 19 + TypeScript + Vite SPA (`frontend/`) and an Express 5 + MongoDB + Cloudflare R2 REST API (`backend/`).
- **Public browsing surfaces:** Home feed (`/`), Videos (`/videos`), Tweets (`/tweets`), Video Watch (`/watch/:videoId`), Tweet Watch (`/tweets/:tweetId`), Public Channel (`/channel/:username`, `/:handle`), Explore (`/explore/:category`), Search (`/search`), Help (`/help`), and Settings (`/settings`).
- **Authenticated member & creator surfaces:** Create (`/create/video`, `/create/tweet`), Creator Studio (`/studio`), Subscriptions (`/subscriptions`), Watch History (`/history`), Playlists & Watch Later (`/playlists`, `/playlists/:playlistId`, `/playlists/watch-later`), and Liked Videos (`/liked`).
- **Playback & telemetry:** Vidstack media player runs on the Video Watch page (`/watch/:videoId`) with 10-second active playback tracking for view counts and watch history; feed cards use static image thumbnails.
- **Sessions & media storage:** Cookie-based JWT auth (`accessToken` + `refreshToken`, plus optional Google OAuth) and direct-to-Cloudflare-R2 pre-signed uploads for avatars, cover images, videos, and thumbnails.

## Capabilities and Constraints

- **Implemented capabilities:**
  - Alternating section-based Home feed (Video Sections and Tweet Sections) with persisted category filtering.
  - Video upload and publishing, Vidstack watch player, related recommendations, likes, and watch history.
  - Tweet composer, feed, detail page, and 1-level threaded comment replies with `@username` mentions, `(edited)` indicator, and likes.
  - Channel profiles with Videos, Tweets, and Playlists tabs; channel subscriptions; playlists CRUD and Watch Later; global search with type and date filters; Creator Studio stats and publish controls; FAQ/help and feedback submission.
- **Durable constraints:**
  - Guest browsing must remain open for feeds, watch pages, tweets, public channels, explore categories, and search.
  - Vidstack player is scoped to the Video Watch page, not mounted inside feed cards.
  - Tweets are a first-class NovaPlay format rather than a short-video feed or Twitter/X clone.
  - All surfaces must support Light, Dark, and Night themes via the shared CSS custom property system.
- **Open / undecided:**
  - Formal UX copy tone/voice rules were not specified during init; keep copy clear, direct, and grounded without inventing unconfirmed claims.

## Brand Commitments

- **Name:** NovaPlay.
- **Theme commitment:** Built-in **Light**, **Dark**, and **Night** themes (`frontend/src/styles/themes.css`, `frontend/src/store/theme.store.ts`) must be preserved and supported consistently across every surface.
- **Identity:** NovaPlay owns its combined video + Tweet experience directly without imitating another platform's brand.

## Evidence on Hand

- **Repository ground truth:** `README.md`, `openspec/project.md`, `openspec/specs/`, `frontend/src/`, and `backend/src/`.
- **Absences (do not fabricate):** `frontend/public/` currently contains no marketing media, brand illustrations, testimonials, customer logos, press quotes, or benchmark claims. Future work must not invent social proof, view/creator metrics, or unverified claims.

## Product Principles

1. **Open discovery first:** Keep feeds, video watch pages, tweet threads, channels, and search browsable without forcing sign-in.
2. **Written dialogue alongside video:** Treat creator Tweets and threaded comment replies as primary community surfaces rather than secondary clutter or vertical short clips.
3. **Predictable creator workflows:** Keep uploading, publishing, and studio management straightforward and transparent.
4. **Multi-theme parity:** Every page, card, dialog, and state must remain clear and legible across Light, Dark, and Night themes.
5. **Accessible by construction:** Build keyboard-navigable, semantically structured interfaces that meet WCAG AA across playback, navigation, and forms.

## Accessibility & Inclusion

- Target **WCAG 2.1 AA** compliance and full keyboard navigation across the Vidstack video player, collapsible desktop/mobile sidebar and navbar search, modals/dialogs, and auth/upload/comment forms, verified across Light, Dark, and Night themes.
