---
name: "ShadowMe Design System"
description: "Calm, high-clarity SaaS design system for ShadowMe, an AI interview and hiring workspace powered by local inference."
---

## Overview

ShadowMe is an AI workspace for both sides of the interview table: job seekers polishing resumes and practising mock interviews, and interviewers screening resumes and scoring candidates—all running locally on the user's machine.

The aesthetic is modern, calm, and precision-driven, taking cues from Linear, Vercel, and Stripe. Surfaces rely on crisp zinc neutrals, generous whitespace, `16px` (`rounded-2xl`) cards with subtle `1px` borders, and soft ambient elevation. **Inter** drives all UI copy and metrics with `tabular-nums`, paired with **JetBrains Mono** for extracted resume text and technical metadata. **Indigo-Violet** (`#5B4BDB`) anchors primary actions and brand gradients (`#5B4BDB` → `#7C3AED`), while **Emerald** (75–100), **Amber** (50–74), and **Red** (0–49) are reserved strictly for candidate and resume scores.

## Colors

- **Brand & Primary:** Indigo-Violet (`#5B4BDB`) with a deeper accessible primary (`#422EC2`) for text-on-primary buttons in light mode, and a soft lavender (`#C6C0FF`) in dark mode.
- **Neutrals:** Clean zinc-tinted whites (`#FFFFFF`, `#FAFAFA`, `#F4F4F5`) and deep zinc darks (`#09090B`, `#18181B`, `#27272A`) with `1px` hairline borders (`#E4E4E7` light / `#27272A` dark).
- **Status Colors:** Strictly semantic for scores and evaluation states:
  - **Good (75–100):** Emerald (`#10B981` ring/bar, `#047857` text on `#ECFDF5` light; `#34D399` on `#064E3B` dark).
  - **Okay (50–74):** Amber (`#F59E0B` ring/bar, `#B45309` text on `#FFFBEB` light; `#FBBF24` on `#451A03` dark).
  - **Weak (0–49):** Red (`#EF4444` ring/bar, `#B91C1C` text on `#FEF2F2` light; `#F87171` on `#450A0A` dark).

```yaml
colors:
  brand: "#5B4BDB"
  brand-violet: "#7C3AED"
  score-good: "#10B981"
  score-okay: "#F59E0B"
  score-weak: "#EF4444"
  light:
    primary: "#422EC2"
    on-primary: "#FFFFFF"
    primary-container: "#EEF2FF"
    on-primary-container: "#3730A3"
    secondary: "#52525B"
    on-secondary: "#FFFFFF"
    secondary-container: "#F4F4F5"
    on-secondary-container: "#27272A"
    background: "#FAFAFA"
    on-background: "#09090B"
    surface: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FAFAFA"
    surface-container: "#F4F4F5"
    surface-container-high: "#E4E4E7"
    on-surface: "#09090B"
    on-surface-variant: "#52525B"
    outline: "#71717A"
    outline-variant: "#E4E4E7"
    good-container: "#ECFDF5"
    on-good-container: "#047857"
    okay-container: "#FFFBEB"
    on-okay-container: "#B45309"
    weak-container: "#FEF2F2"
    on-weak-container: "#B91C1C"
    inverse-surface: "#18181B"
    inverse-on-surface: "#FAFAFA"
  dark:
    primary: "#C6C0FF"
    on-primary: "#1E1B4B"
    primary-container: "#312E81"
    on-primary-container: "#E0E7FF"
    secondary: "#A1A1AA"
    on-secondary: "#18181B"
    secondary-container: "#27272A"
    on-secondary-container: "#E4E4E7"
    background: "#09090B"
    on-background: "#FAFAFA"
    surface: "#111113"
    surface-container-lowest: "#09090B"
    surface-container-low: "#18181B"
    surface-container: "#1F1F23"
    surface-container-high: "#27272A"
    on-surface: "#FAFAFA"
    on-surface-variant: "#A1A1AA"
    outline: "#71717A"
    outline-variant: "#27272A"
    good-container: "#064E3B"
    on-good-container: "#6EE7B7"
    okay-container: "#451A03"
    on-okay-container: "#FCD34D"
    weak-container: "#450A0A"
    on-weak-container: "#FCA5A5"
    inverse-surface: "#FAFAFA"
    inverse-on-surface: "#18181B"
```

## Typography

**Inter** is used across all display, headline, title, body, and label roles for crisp legibility at dense dashboard scales. **JetBrains Mono** is used for extracted resume plain text, local model identifiers (`gemma3:4b`), and tabular figures. Every numeric score, percentage, and date uses `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -1.2px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.8px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.6px
  headline-md:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.4px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop workspace uses a fixed `256px` (`w-64`) left sidebar and a fluid main content area capped at `1200px` max width with `32px` outer padding (`24px` on tablet, `16px` on `390px` mobile). On mobile (`< 1024px`), the sidebar collapses into a sticky `56px` top bar with a hamburger drawer trigger. Spacing follows an `8px` base grid (`4px` half-step for micro-alignments).

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  3xl: 48px
```

## Elevation & Depth

Cards use a flat-plus-hairline strategy: `1px` solid borders (`outline-variant`) paired with subtle ambient shadows (`shadow-sm` / `0 1px 2px rgba(9,9,11,0.04)`) in light mode, and clean tonal surface steps (`#111113` on `#09090B`) in dark mode. Floating previews on the landing page use soft diffused shadows (`0 20px 40px -12px rgba(9,9,11,0.12)`).

## Shapes

Cards and panels use `16px` (`rounded-2xl`) corners; inner nested boxes, inputs, and buttons use `8px` (`rounded-lg`) or `12px` (`rounded-xl`); pills, badges, and segmented switches use `9999px` (`rounded-full`).

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and unobtrusive (`150ms` `ease-out` on hover/focus color and opacity shifts). Progress rings and horizontal score bars animate smoothly on mount (`300ms`). Respect `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Calm, encouraging, direct, and analytical—never hyperbolic or buzzword-heavy.
- **Capitalisation:** Sentence case for all headings, nav items, buttons, and table headers.
- **Domain Realism:** Use authentic Indian tech-market roles, locations (Bengaluru, Hyderabad, Remote), and companies (Razorpay, Zerodha, Swiggy, CRED, Groww) with realistic INR/local context.
- **Formatting:** Scores are always shown as integers `0–100` inside circular progress rings or beside thin horizontal bars, with `tabular-nums`.

## Components

The original Stitch export had component sticker sheets; in this codebase the components live in `src/components/ui.tsx`. For reference, Stitch listed them as files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
