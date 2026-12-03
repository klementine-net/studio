# How Studio is laid out, and why

A decision that changes is changed here in the same step.

## What it is

A place where a whole app is designed by a person and the agent they already have. The agent works over MCP. The person looks,
points, comments and changes things by hand.

It is an endless canvas, but nothing on it is a picture of an app: every screen is made of living parts in the browser's own layout. What
every app needs (settings, getting in, getting something back) is in a registry the agent takes it from.

Three decisions shape the rest:

- **No chat and no model of its own.** Whoever designs with an agent already has one, in a terminal or a desktop app, and a second one
  beside the canvas is worse at everything. Pointing at something and saying what should be different is right, though. So what is
  said in the window is a **comment**: it stays on the thing until it is done.
- **The list of what an app needs is for the agent.** For a person, dots for everything that is missing are a scolding sidebar. The agent gets
  the list over MCP. The person sees the app's screens in **groups that the agent or the person names**, and can filter them.
- **An app has context.** Pages of text (a Readme, a plan, what was decided) that both write and both read, so an agent never starts
  from nothing.

## The organising idea

**Two hands on one app. Ink is yours, orange is your agent's.**

You work on the same screens with the same acts. What you point at has an ink outline. What the agent changed has an orange one until
you do the next thing, and its last piece of work can be taken back as one. Nothing else in the window is orange, except
Klementine's face on Home, the mark of the family.

## The frame

The shape and the measures are those of [Tiles](https://github.com/klementine-net/tiles), so the two feel like one family.

1. **The rail:** the full height of the window, 256 px. A tree of screens needs the room. The wordmark, Home, in an app
   Comments, then one list that scrolls: at Home the apps; in an app its **context**, then its **screens**. Sections under each other and no tabs:
   what is open is seen at once.
   - **Screens** are a tree of groups. Groups are paths (“Settings / Members”), so it is as deep as somebody wants. Few screens stand open, many
     begin folded. A screen is dragged to another place, a group is renamed where it stands. A filter leaves what is looked for, there and on the table.
   - At its foot how Studio itself looks, light or dark. The app's look is another thing and stands in the footer.
2. **The table:** the canvas, a step darker than the window. A group is a lane with its name above it, so the table and the tree say the same.
3. **The bar,** at the bottom of the table: your few tools, then the field for a comment. What you picked stands in front of what you
   write. Nothing picked: the comment is about the whole app.
4. **The card,** beside what you picked: first the choice that matters most, then its words, then how it stands. Never a free number or
   colour. One thing at a time: while the registry or a thread is open, the card waits.
5. **Comments,** beside the table when asked for: yours to look at first, then what the agent has to do, what is done folded away.
6. **The footer** (40 px): where you are, the one thing to know now (no connection, what the agent is doing, or what it did and the way to
   take it back), how the app looks, and “Use it”.

Not there, because nobody has missed it yet: a window for settings, a search over everything, a rail that can be resized. The whole of Studio's settings
is one key, and the filter finds screens.

## Comments

- A comment sits on a thing, a screen, or the whole app. Its pin stands at the thing's corner and keeps its size at every zoom; pins
  that would lie on each other become one with a number.
- An open thread stays in view at the edge while its thing is panned away: an answer often names other screens. A half-written answer is kept
  when the thread closes, for as long as the window is open.
- Every comment has a number, so “do comment 3” works in a terminal.
- A press on a pin opens the thread beside it: the words, the answers, a field, and the key that puts it away.
- Nothing can be pushed to an agent. So the list has the sentence to say to it, and `app_read` begins with what is open.
- Three states, no overlap: **open** (the agent has to do something), **answered** (the agent did it or asks back: your turn),
  **resolved** (done, out of the way, can be opened again). Only the person resolves. An answer by the person makes it open again.
- A comment whose thing is gone stays with its screen and says what it was about.

## What is one piece of work

Everything an agent does since the person last changed something, or within ten minutes, is one piece: one outline, one list of what was done, one way
back. As soon as the person does something, the next change begins another. Comments and answers are never taken back.

## Context

A page is Markdown for the agent and a paper for the person: written in place, no card around it, in the middle of the window where the table
was. It has an address of its own. Whoever wrote last is named. The agent can't write over a page that changed since it read it.

## What the agent gets

One address for all apps, `http://localhost:5208/mcp`. Tools are named after what they work on (`app_read`,
`screen_edit`, `comments_read`). No tool runs code. A refusal says the right shape. `app_read` gives the Readme first, then the groups with
the screens, the open comments, and what a person would miss.

## Grid, type, colour

- **Rhythm:** 4 px. Rows in the rail 30, places 34, keys 32.
- **Type:** Instrument Sans in two weights (400, 600). Sizes: 12, 13, 14, 15 and one large line on Home and on a page.
- **Colour:** paper, ink and one grey between them, light and dark. Orange is the agent. Red only where something is removed.
- **Surfaces:** flat. Only what lies on top (the bar, the card, a menu, a window) has a shadow.

## Motion

- A press answers at once: a key gives way by 3 %.
- What a hand opens grows out of what was pressed, 160 ms, strong ease-out, and leaves in 110. What a key opens is there.
- A press on a screen, a group or a comment takes the view there in 260 ms, so it is seen where one lies from the other. Whoever moves the table
  meanwhile has it.
- What the agent puts on the table arrives from below, 8 px, 240 ms, one after the other (45 ms). What it moves glides. A screen that only comes into
  view was there before and does nothing.
- Lists that change by themselves: in from below, out in 120 ms, the rest glides (220 ms).
- With reduced motion nothing moves, things only fade.

## Size classes

Regular only: 1000 × 680 and up. Designing an app on a phone is another product.

## What is ours, and what isn't

The registry is the product: which jobs an app has, when to take which way, the rules that go with it, and what is told to an agent. What it stands on
is taken from where it is good: the canvas is [svelte-draw](https://github.com/klementine-net/svelte-draw), the layout is the browser's, so a
switch in a screen is a switch and not a drawing of one.

## The same everywhere

An app's places (the box called “Places”) are on most of its screens. Taking a way gives its screens the places the app already
has, with the right one open, and its name instead of the example's. A change to them is made the same on all screens with one
press, never by itself: somebody can want one screen to differ. The screens of the registry know each other by name and by job, so they
connect as they arrive.

## Near and far

From far away the table is a map: lane after lane, about as wide as the window. Names keep their size until the room above a screen
gets too low for them, then they shrink with it and never lie on a screen.
