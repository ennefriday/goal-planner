# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(One React app. Capacitor packages it for Android, Tauri for Windows. iPhone uses the web version.)

## Stack

Chosen by the user: React, Vite and TypeScript for the app; Capacitor; Tauri; Astro for the landing
page; Supabase; Cloudflare. Details are in `docs/ARCHITECTURE.md`.

## Users

- **First:** the owner, using it every day on an Android phone.
- **Next:** a few invited people on Android, iPhone and Windows.
- **Later:** the public, through the Play Store.

They may have one goal or ten, and be very organised or not at all. They open Goalwren several times
a day for a few seconds, and sit down with it for longer about once a week.

## Product Purpose

Goalwren turns an ambition into daily action and helps people build discipline and consistency.

> Big achievements are built through intentional planning and consistent daily actions.

Success means a person still opens it after a month because it helps them, and can say what they are
working towards, what to do today, and how consistent they have been.

## Positioning

Most habit apps don't know why you do a habit. Most goal apps don't know what you did today.
Goalwren connects the two, and lets each person choose how much structure sits between them.

## Operating Context

Goal → Plan → Milestone → Task → Habit or Routine → Daily check-in

Every layer is optional. Goal to habit is valid. So is a task with no goal.

- **Several times a day:** see Today, tick habits and tasks.
- **Morning, optional:** choose up to three things that matter.
- **Evening:** a check-in that takes under a minute, and journaling for those who want it.
- **Weekly:** look back, then adjust the plan.

## Capabilities and Constraints

**In the first release**

- Accounts with Google or email. Guided onboarding right after sign-up.
- Goals, plans, milestones, and tasks with checklists.
- Habits with flexible schedules, streaks and history. Routines with a step-by-step mode.
- Daily check-in. Journal with search and its own lock.
- Calendar. Progress charts from real data. Trash, archive and history.
- Reminders with follow-ups, quiet hours and per-type control.
- Streak marks and badges. Light and dark themes. Export your data. Delete your account.

**Constraints**

- Daily actions work with no internet. Signing up and first sign-in need a connection.
- Reminders on iPhone need Goalwren on the home screen and an internet connection.
- Must stay smooth on a low-cost Android phone.
- English only at first. Text is kept separate from code so languages can be added.

**What we won't build**

- Points, levels, leaderboards or a single "productivity score".
- Social feeds, sharing or team workspaces.
- AI coaching.
- Repeating tasks. Something that repeats is a habit.
- Photos in journal entries, or two-way sync with other calendars, in the first release.
- Payments. Nothing in the design should block adding them later.

## Brand Commitments

- Name: Goalwren.
- Feel, in the user's words: premium, calm, modern, warm, encouraging, highly functional.
- Vibrant but well-judged colour using 60-30-10. Two themes, in the app and on the landing page.
- Short text. The interface should explain itself. No generic dashboard look.

## Evidence on Hand

None yet. There are no testimonials, user numbers or press. The landing page must not invent any.

## Product Principles

1. Today comes first. The daily tap is the most important action in the product.
2. Structure is offered, never required.
3. History stays true. Editing a plan never rewrites what already happened.
4. Encourage consistency without shame. A broken streak is a fact, not a telling-off.
5. Every number can be explained in one sentence.

## Accessibility & Inclusion

Target WCAG 2.2 AA: readable contrast, 44px touch targets, full keyboard use on desktop,
screen-reader labels, large text support and reduced motion. Never use colour alone to show state.
