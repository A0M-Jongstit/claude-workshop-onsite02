# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository overview

This repo contains a single static file, `parking-booking.html` — a Thai-language parking spot reservation and status-check demo. There is no build system, package manager, linter, or test suite. All logic, markup, and styling live in this one file.

## Running

Open `parking-booking.html` directly in a browser (double-click, or `file://` path) — no server or build step required. All dependencies (Tailwind CSS, Alpine.js, Google Fonts) load from CDN at runtime, so an internet connection is needed for correct styling/behavior.

There is no lint or test command in this repo.

## Architecture

- **Tailwind CSS** (via `cdn.tailwindcss.com`, configured inline in a `<script>` block in `<head>`) handles all styling — no separate CSS file.
- **Alpine.js** (via CDN) provides reactivity. The entire app is one Alpine component, `parkingApp()`, defined in the `<script>` block at the bottom of the file and bound to `<body x-data="parkingApp()">`.
- **State is in-memory and client-side only** — `spots` (30 mock parking spots across zones A/B/C, 10 each) and `bookings` (an array of reservations, seeded with mock data in `init()`) live in the Alpine component's data. Nothing persists across a page reload, and there is no backend/API — this is a pure frontend mock.
- **Two top-level views** toggled by `view` (`'booking'` | `'status'`), switched via `switchView()`:
  - **Booking wizard** (`view === 'booking'`): a 4-step flow driven by the `step` integer (1 = pick date/time/spot, 2 = enter name/phone, 3 = confirm, 4 = success screen). Each step is a `<div x-show="step === N">` block; there is no routing, just conditional rendering.
  - **Status view** (`view === 'status'`): a per-zone table showing availability by time slot for a selected date.
- **Availability logic** is centralized in `isAvailable(spotId, date, timeSlotId)`, which checks the `bookings` array for a time-range overlap (`overlaps()`) against the requested slot. Time slots (`morning`, `afternoon`, `evening`, `fullday`) are defined once in `timeSlotOptions` with numeric hour ranges — this is the single source of truth for slot labels and overlap math, referenced by both the booking grid and the status table.
- Confirming a booking (`confirmBooking()`) pushes a new record onto `bookings` and generates a sequential `PK-XXXX` reference; this immediately affects `isAvailable()` results for the status view and for re-selecting spots in the wizard.

When modifying behavior, keep in mind everything is one file: new UI states typically mean adding a field to the Alpine `data()` object and a new `x-show`/`x-if` block, not new files or components.

## Data handling rules

- No guessing: if the information isn't available, state "No data found."
- No padding: use only data from the provided files/connectors. Do not add anything from general knowledge.
- No rounding: numbers must match the source exactly. Do not round.
- When unsure: ask before acting. Do not assume.
