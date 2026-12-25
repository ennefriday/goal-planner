---
name: Goalwren
description: A calm white page where each part of life has its own colour, and doing something fills it in.
colors:
  bg: "#FFFFFF"
  surface: "#F3F3F6"
  ink: "#17161F"
  muted: "#5D5B6B"
  line: "#E4E3EA"
  primary: "#17161F"
  on-primary: "#FFFFFF"
  dark-bg: "#121118"
  dark-surface: "#1E1D27"
  dark-ink: "#F4F3F8"
  dark-muted: "#C4C2D0"
  dark-line: "#302E3C"
  dark-primary: "#F4F3F8"
  dark-on-primary: "#17161F"
  area-health: "#F4614E"
  area-health-solid-dark: "#F4614E"
  area-health-on: "#27100C"
  area-health-tint: "#FDE6E3"
  area-health-tint-dark: "#4D2626"
  area-education: "#FFC93A"
  area-education-solid-dark: "#FFC93A"
  area-education-on: "#292009"
  area-education-tint: "#FFF6DF"
  area-education-tint-dark: "#504121"
  area-career: "#1F4FD0"
  area-career-solid-dark: "#2C5AD3"
  area-career-on: "#FFFFFF"
  area-career-tint: "#DBE3F7"
  area-career-tint-dark: "#152148"
  area-business: "#6B3413"
  area-business-solid-dark: "#86593D"
  area-business-on: "#FFFFFF"
  area-business-tint: "#E7DFD9"
  area-business-tint-dark: "#291A17"
  area-financial: "#58CE97"
  area-financial-solid-dark: "#58CE97"
  area-financial-on: "#0E2118"
  area-financial-tint: "#E4F7EE"
  area-financial-tint-dark: "#244239"
  area-relationships: "#C2256E"
  area-relationships-solid-dark: "#C2256E"
  area-relationships-on: "#FFFFFF"
  area-relationships-tint: "#F5DCE8"
  area-relationships-tint-dark: "#40162E"
  area-spiritual: "#3D2587"
  area-spiritual-solid-dark: "#6A57A3"
  area-spiritual-on: "#FFFFFF"
  area-spiritual-tint: "#E0DCEC"
  area-spiritual-tint-dark: "#1D1635"
  area-mental: "#49B6E0"
  area-mental-solid-dark: "#49B6E0"
  area-mental-on: "#0C1D24"
  area-mental-tint: "#E2F3FA"
  area-mental-tint-dark: "#203C4C"
  area-personal: "#0A5560"
  area-personal-solid-dark: "#2C6D76"
  area-personal-on: "#FFFFFF"
  area-personal-tint: "#D8E4E6"
  area-personal-tint-dark: "#10232B"
  area-others: "#8C8A9B"
  area-others-solid-dark: "#8C8A9B"
  area-others-on: "#161619"
  area-others-tint: "#EDECEF"
  area-others-tint-dark: "#32303A"
typography:
  display: { fontFamily: "Urbanist, system-ui, sans-serif", fontSize: "2rem", fontWeight: 800, lineHeight: 1.1 }
  title: { fontFamily: "Urbanist, system-ui, sans-serif", fontSize: "1.25rem", fontWeight: 700, lineHeight: 1.15 }
  body: { fontFamily: "Urbanist, system-ui, sans-serif", fontSize: "1rem", fontWeight: 500, lineHeight: 1.5 }
  label: { fontFamily: "Urbanist, system-ui, sans-serif", fontSize: "0.875rem", fontWeight: 600, lineHeight: 1.3 }
rounded: { sm: "8px", md: "14px", lg: "22px", full: "999px" }
spacing: { xs: "4px", sm: "8px", md: "16px", lg: "24px", xl: "40px" }
components:
  button-primary: { backgroundColor: "{colors.primary}", textColor: "{colors.on-primary}", rounded: "{rounded.md}", height: "52px" }
  button-quiet: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", rounded: "{rounded.md}", height: "52px" }
  tile: { rounded: "{rounded.lg}", padding: "16px", height: "158px" }
  row: { height: "56px", padding: "0 16px" }
  tab-bar: { backgroundColor: "{colors.bg}", height: "64px" }
---

# Design System: Goalwren

Status: chosen by the user on 2026-12-23 (Mosaic). Not built yet. Values may be tuned once on a real phone.

## Overview

**Each part of life has a colour. Doing something fills it in.**

The page is quiet: white or near-black, one typeface, black buttons. Colour belongs to the user's life
areas, or to a goal the user gave its own, never to decoration. In the morning Today is pale. By evening it is full of colour. That change is
the reward, so the app doesn't need points or cheering.

## Colors

**60-30-10:** 60% page, 30% soft area tints, 10% solid area colour, earned by finishing things.

| State | Tile or row | Text |
|---|---|---|
| To do | area's soft tint | ink |
| Done | area's solid colour, with a tick | the area's own text colour |
| Overdue | soft tint, plus the word "Overdue" and an icon | ink |
| Paused | surface grey | muted |

**Life areas.** Each has a solid, a text colour for on top of it, and a soft tint for each theme.

| Area | Solid, light | Solid, dark | Text on it | Tint, light | Tint, dark | Icon |
|---|---|---|---|---|---|---|
| Health and fitness | `#F4614E` | `#F4614E` | `#27100C` | `#FDE6E3` | `#4D2626` | `heart-pulse` |
| Education | `#FFC93A` | `#FFC93A` | `#292009` | `#FFF6DF` | `#504121` | `graduation-cap` |
| Career | `#1F4FD0` | `#2C5AD3` | `#FFFFFF` | `#DBE3F7` | `#152148` | `briefcase` |
| Business | `#6B3413` | `#86593D` | `#FFFFFF` | `#E7DFD9` | `#291A17` | `store` |
| Financial | `#58CE97` | `#58CE97` | `#0E2118` | `#E4F7EE` | `#244239` | `wallet` |
| Relationships | `#C2256E` | `#C2256E` | `#FFFFFF` | `#F5DCE8` | `#40162E` | `users` |
| Spiritual | `#3D2587` | `#6A57A3` | `#FFFFFF` | `#E0DCEC` | `#1D1635` | `flame` |
| Mental | `#49B6E0` | `#49B6E0` | `#0C1D24` | `#E2F3FA` | `#203C4C` | `brain` |
| Personal | `#0A5560` | `#2C6D76` | `#FFFFFF` | `#D8E4E6` | `#10232B` | `user` |
| Others | `#8C8A9B` | `#8C8A9B` | `#161619` | `#EDECEF` | `#32303A` | `shapes` |

- An item takes the area of its goal. A standalone habit or task takes the area the user picks, or Others.
- A colour means a part of life, or a goal the user gave its own. The icon and the name are always the area's.
- Custom areas choose from these ten colours, so every colour stays readable.
- Colour never works alone. Every area also has an icon and a name, and "done" always has a tick.
- Deep colours are lifted in the dark theme so finished tiles stand out from the page.
- The ten were tested for text contrast (4.5:1 or better) and for separation with red-green colour blindness.

**Buttons and selection** use ink, not an area colour, so they never look like a life area.

**Errors** use words and an icon in ink on the surface colour. Red is not used for errors, because coral
means Health.

**The logo** is four tiles: coral `#F4614E`, light coral `#FF9D8F`, violet `#6A57A3` and deep violet `#3D2587`. On a dark
ground the violets are `#8F7CC9` and `#6A57A3`. The one source is `apps/app/public/icon.svg`. Whoever shows it on a dark
ground sets `--mark-3` and `--mark-4`. After a change, run `node web/images.ts` in `apps/app` and
`pnpm --filter @goalwren/landing stills`, and change the Android drawables, the Windows icons and the two emails by hand.

## Typography

Urbanist for everything, bundled with the app so it works offline. Weights 500, 600, 700 and 800.

- Sizes: 14, 16, 20, 24, 32. One 32 per screen. Nothing below 14 except tab labels at 12.
- Urbanist has no equal-width digits, so numbers that must line up in a column are right-aligned.
- Sentence case everywhere. Journal text is 17 with 1.6 line height, at most 70 characters a line.

## Layout

- Phone: 16px side margins, 10px between tiles. Tiles in two columns. Bottom tabs: Today, Goals, Habits,
  Journal, and More, which holds the rest. Add button at the bottom right.
- With more than eight items, or large text switched on, Today uses rows instead of tiles. The user can also
  choose rows.
- Desktop (from 900px): sidebar on the left, content up to 1120px, tiles in three or four columns. Details
  open beside the list, not over it.
- Touch targets are at least 44px.

## Elevation & Depth

Flat. Layers are shown by tint, not shadow. Only things that float have one soft shadow: the add button,
menus and sheets (`0 8px 20px rgb(0 0 0 / 0.18)`).

## Shapes

Tiles 22px, buttons and inputs 14px, small chips 8px, ticks and dots round. No borders on tiles. Lists use one
thin line between rows.

## Components

- **Tile:** time and tick on top, name and one short line below. The whole tile is the button.
- **Tick:** one tap fills the tile, with a light vibration. Tapping again undoes it.
- **Add:** one sheet with a name field. Everything else is optional and starts closed.
- **Progress bar:** 8px, in the area's solid colour on its tint, with the number beside it.
- **Badge:** a small tile with its own icon, on Progress. It is pale with a grey icon until it is earned, then solid
  with a check. The fifteen use the area colours except the grey one, placed so that no two neighbours share one. They
  are the only place where an area colour means neither a part of life nor a goal.
- **Milestone path:** the goal page shows milestones as stops on a path, ending at the goal.
- **Charts:** area colours for areas, ink for totals. Direct labels where they fit, no gridline clutter.
- **Empty:** one line saying what goes here and one button. **Loading:** pale blocks in the final layout.
- **Focus:** 3px ink outline with a 2px gap.

**Motion.** Only movement and fading.

| Moment | Motion |
|---|---|
| Press | the control shrinks to 97% under a finger, or moves down 1px under a mouse, 180ms |
| Tick | a solid layer fades in, 180ms, while the tick pops up from half its size, 260ms |
| Progress bar | grows or shrinks to its new length, 400ms |
| Screen change | 12px slide with fade, 200ms |
| Sheet | slides up, 240ms |
| Icon in the main menu | does one small thing of its own when tapped: a check lands, a flag waves, 420ms |
| Any other icon | answers once when its button is used, 420ms: a plus turns, a magnifier swings, an arrow nudges, the filter's handles slide, a play, pause, star or check pops. The list is in `icon-motion.ts` |
| A goal that changes colour | the old colours fade away over the new ones, 400ms |
| A number that changes | the old one leaves and the new one comes in, up when it grows and down when it shrinks, 320ms |
| A list that changes | what stays glides to its new place and what is new slides in 12px, 240ms. What is gone fades, 180ms |
| Part of a form that opens | comes down 8px and fades in, 240ms |
| Streak that grows | its flame flickers once, 420ms |
| Message or card that leaves | sinks 12px and fades, 180ms |
| Streak mark or badge | once the user has paused for a second, one card rises and fades in, 400ms. Its tiles fill, then it waits for a tap |

Easing is `cubic-bezier(0.2, 0.8, 0.2, 1)`. Small things that land, such as a check or a star, may go a little
too far and back: `cubic-bezier(0.3, 1.5, 0.5, 1)`. With reduced motion on, changes are instant.

Movement never makes anyone wait. The page changes at once and only a picture of it moves, so storage, taps and
screen readers don't notice. What is pressed while it glides stays under the finger until it is let go. More than
three new or gone items are another list, not a change to this one, and don't fly in. In code: `Glide`, `Roll` and
`Streak` in `packages/ui`.

## Do's and Don'ts

- Do let colour mean one thing: a part of the user's life, or a goal the user gave its own.
- Do keep unfinished things pale. Solid colour is earned.
- Do check each new screen in both themes and in greyscale.
- Don't use gradients, glows, glass or coloured side stripes.
- Don't put an area colour on navigation, buttons or errors.
- Don't show more than one celebration at a time.
