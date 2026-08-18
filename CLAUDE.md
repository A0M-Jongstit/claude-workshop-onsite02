# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository overview

This repo is a Next.js (App Router, TypeScript) app implementing `parking-booking`, a Thai-language parking spot reservation and status-check demo. It began life as a single static HTML file (Alpine.js + Tailwind CDN) and was ported to Next.js in Phase 1; the original prototype is no longer in the repo.

## Running

- `npm install` once.
- `npm run dev` — starts the Next.js dev server (Turbopack) at http://127.0.0.1:3000.
- `npm run build` / `npm run start` — production build and serve.

## Lint, format, and test

- `npm run lint` — ESLint via `eslint-config-next` (core-web-vitals + TypeScript rules), config in `eslint.config.js`.
- `npm run format` / `npm run format:check` — Prettier over TS/JS/JSON/MD/CSS, config in `.prettierrc.json` / `.prettierignore`.
- `npm test` — Playwright end-to-end tests in `tests/`, driving the app against the Next.js dev server (Playwright's `webServer` starts `npm run dev` automatically). `npm run test:ui` opens the Playwright UI runner.

## Architecture

- **Tailwind CSS v4** (`app/globals.css`, `@theme` block) handles all styling — brand color scale and the Kanit font are defined there as CSS custom properties. No `tailwind.config.js`; Tailwind v4 is CSS-first config.
- **React state** (via `useState` in `components/ParkingApp.tsx`) replaces the old Alpine.js component — `ParkingApp` owns all app state and passes data/callbacks down to `Header`, `BookingWizard`, and `StatusView`.
- **State is in-memory and client-side only** — `spots` (30 mock parking spots across zones A/B/C, 10 each, from `generateSpots()`) and `bookings` (seeded via `seedBookings()`) live in `ParkingApp`'s React state. Nothing persists across a page reload, and there is no backend/API — this is a pure frontend mock.
- **Two top-level views** toggled by `view` (`'booking'` | `'status'`), switched via `switchView()` in `ParkingApp`:
  - **Booking wizard** (`components/BookingWizard.tsx`, `view === 'booking'`): a 4-step flow driven by the `step` integer (1 = pick date/time/spot, 2 = enter name/phone, 3 = confirm, 4 = success screen). Each step is a conditionally-rendered block (`step === N && (...)`) — there is no routing.
  - **Status view** (`components/StatusView.tsx`, `view === 'status'`): a per-zone table showing availability by time slot for a selected date.
- **Availability logic** is centralized in `lib/parking.ts`'s `isAvailable(bookings, spotId, date, timeSlotId)`, which checks the `bookings` array for a time-range overlap (`overlaps()`) against the requested slot. Time slots (`morning`, `afternoon`, `evening`, `fullday`) are defined once in `TIME_SLOT_OPTIONS` with numeric hour ranges — this is the single source of truth for slot labels and overlap math, referenced by both the booking grid and the status table.
- Confirming a booking (`confirmBooking()` in `ParkingApp`) pushes a new record onto `bookings` state and generates a sequential `PK-XXXX` reference; this immediately affects `isAvailable()` results for the status view and for re-selecting spots in the wizard.
- `lib/parking.ts` holds all types (`Spot`, `Booking`, `BookingForm`, `TimeSlotOption`, etc.) and pure logic functions (`generateSpots`, `seedBookings`, `slotRange`, `overlaps`, `isAvailable`, `timeSlotLabel`, `formatDate`) — no React or DOM dependencies, so it's straightforward to unit test independently of the UI if that's ever needed.

When modifying behavior, new UI states typically mean adding state to `ParkingApp` and a new conditional block in the relevant component, not necessarily new files — but it's fine to add a new component file under `components/` for a new top-level view, following the existing `Header` / `BookingWizard` / `StatusView` split.

## Coding style

- Indentation: 2 spaces, enforced by `.editorconfig` and Prettier (`.prettierrc.json`) — run `npm run format` before committing.
- TypeScript/JavaScript: single quotes, semicolons, `const`/`let` only (no `var`), `===`/`!==` only — enforced by `eslint.config.js` (`npm run lint`).
- Naming: state and handlers use camelCase (`spotsByZone`, `isAvailable`, `lastBooking`); spot/booking IDs use the existing zone-prefixed scheme (`A1`, `PK-0001`).
- User-facing text is Thai; state keys, prop names, function names, and code comments are English.
- Tailwind utility classes only — styling customization (brand colors, font) lives in the `@theme` block of `app/globals.css`; don't introduce a separate CSS file or a CSS-in-JS approach.
- `'use client'` components (`ParkingApp`, `Header`, `BookingWizard`, `StatusView`) hold UI state and interactivity; `lib/parking.ts` stays framework-agnostic.

## Testing

- Playwright tests live in `tests/` and run via `npm test` (see Lint, format, and test above).
- Any change to booking logic (`isAvailable`, `overlaps`, `confirmBooking`, or the validation in `goToConfirm`) must be covered by a Playwright test — extend `tests/booking.spec.js` or add a new spec file.
- At minimum, keep the golden path covered end-to-end: select spot → step 2 → step 3 → confirm → success screen with a `PK-XXXX` ref, plus the known edge cases (invalid name/phone, an already-booked spot/slot cannot be selected, status view reflects a new booking).
- For UI-visible changes, also run `npm run dev` and click through the change in a browser before considering it done — Playwright checks behavior, not visual correctness.

## Data handling rules

- No guessing: if the information isn't available, state "No data found."
- No padding: use only data from the provided files/connectors. Do not add anything from general knowledge.
- No rounding: numbers must match the source exactly. Do not round.
- When unsure: ask before acting. Do not assume.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
