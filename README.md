# Klementine Studio

Design a whole app together with the agent you already have. Studio is an endless canvas, as in Figma or Penpot, but
nothing on it is a picture of an app: every screen is made of living parts in the browser's own layout. Your agent works
on it over MCP. You watch, point, comment and change things by hand.

![An app on the table: its screens by group, the rail with its context beside it](docs/app.png)

> [!WARNING]
> **Early development.** Studio is young and growing fast: how an app is kept and the tools agents call may change between
> versions. It runs on your computer, for you and your agents; designing with other people over a network comes later.

## What is in it

- **Screens in groups.** The agent or you name the groups (“Getting in”, “Settings / Members”). On the table a group is a lane, in the
  rail a folder. A filter leaves only what you look for.
- **Comments.** Point at a thing and write below the table what should be different. It is pinned there until it is done. Your agent reads the
  open ones, does them and answers; you look and put them away.
- **Context.** Pages of text the agent reads first and writes too: a Readme, a plan, what was decided.
- **A registry.** Agents forget the ordinary 80 % of an app: getting back in, an empty list, a payment that fails. 38 of these jobs are inside,
  23 of them as whole screens for phone and computer, in up to three ways, each with when to take it and the rules that go with it. The agent
  takes them in your app's own words, and is told which ones have no screen yet.
- **Looks.** Five, for the whole app at once, light and dark.
- **Use it.** Press a key and the screens are an app you can click through.

![A comment on a button, and the agent's answer beside it](docs/comment.png)

Everything the agent changes has an orange outline until you do the next thing, and its last piece of work can be taken back as one.

## Run it

Node 24 and pnpm 11.

```sh
pnpm install
pnpm build
pnpm start   # http://localhost:5208
```

`pnpm dev` instead while you work on Studio itself.

Nothing else is needed: no account, no service, no other program. The fonts, the icons and the registry come
with it, and it fetches nothing while it runs. Apps are plain files in `data/` (`STUDIO_FOLDER` for another
folder), made to be kept in Git. A removed app waits in `data/removed/`.

Studio answers this computer only. To reach it from another one, put a name and a lock in front of it yourself, and
add that name to `STUDIO_HOSTS`: it has no sign-in of its own.

## Connect your agent

Any agent that speaks MCP over HTTP. For Claude Code, once:

```sh
claude mcp add --scope user --transport http studio http://localhost:5208/mcp
```

For Codex:

```sh
codex mcp add studio --url http://localhost:5208/mcp
```

Then say what you want: “Design an app in Studio. Ask me what it is for.” Or, after you have looked: “Do my open comments on Hearth in
Studio.” Studio can't call your agent; it reads what you left when you tell it.

## The tools

Twenty, named after what they work on. None runs code, and a refusal says what to write instead.

| Tools                                                                          | What                                                                                                                                                                  |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps_list`, `app_create`, `app_read`, `app_edit`                              | The apps. `app_read` is where an agent begins: the Readme, your open comments, the screens by group, what a person would miss, and the ordinary jobs without a screen |
| `context_read`, `context_write`, `context_remove`                              | The pages of context. Nobody writes over a page that changed since they read it                                                                                       |
| `screen_read`, `screen_create`, `screen_edit`, `screen_same`, `screen_picture` | A screen as an outline with ids, changed in steps that are done all or none, and looked at as a picture (taken by a window that has the app open)                     |
| `screens_find`, `screens_arrange`, `screens_remove`                            | Words on all screens, found and put otherwise in one go; groups and their order                                                                                       |
| `registry_find`, `registry_read`, `registry_take`                              | Ways, frames, parts and looks, and a way put on the table in your app's words                                                                                         |
| `comments_read`, `comment_write`                                               | Your comments, its answers, and questions of its own                                                                                                                  |

## A screen, as data

```json
{
	"flow": "column",
	"w": "fill",
	"h": "fill",
	"pad": 24,
	"gap": 16,
	"fill": "ground",
	"children": [
		{ "text": "Pages", "role": "title" },
		{ "part": "row", "props": { "title": "Moving day", "hint": "Nora, yesterday", "act": "more" } }
	]
}
```

A thing leads somewhere with `go`: to a screen by its name, to the first screen of a job (`job:help`), to the app's first
(`start`) or `back`. Places lead to the screen with their name by themselves. So the screens of the registry find each
other, and “Use it” leads from one to the next. What only happens (a fault, a limit, an empty list) is picked from the list
at the top.

Space comes in steps and colour in roles. There are no free numbers and no colours, so whatever anybody
writes still fits the look, and another look changes everything at once.

## This repository

| Folder                                                   | What                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/lib/core`                                           | Studio without a window: plain TypeScript that Node runs. The tree a screen is made of (`tree.ts`), what is checked (`valid.ts`), the one place every change goes through (`studio.ts`), how screens lie (`lanes.ts`), context and comments (`app.ts`), the tools (`tools.ts`) |
| `src/lib/core/ways`, `jobs.json`, `parts.ts`, `looks.ts` | The registry, as data                                                                                                                                                                                                                                                          |
| `src/lib/parts`                                          | How the parts look: one Svelte component and one stylesheet that reads nothing but the look                                                                                                                                                                                    |
| `src/lib/canvas`                                         | The table: [svelte-draw](https://github.com/klementine-net/svelte-draw) with screens as its shapes, picking and dragging inside them, groups, pins, pictures                                                                                                                   |
| `src/lib/ui`                                             | The window around it: the rail, the bar, the card, the footer, comments, the paper for context                                                                                                                                                                                 |
| `src/lib/server`                                         | An open app on the server (`room.ts`), and the agents' door (`door.ts`)                                                                                                                                                                                                        |

Why it is the way it is: [DESIGN.md](DESIGN.md).

```sh
pnpm check && pnpm test && pnpm lint
```

## Not there yet

- Export to code.
- Parts and looks of your own, and pictures in a screen (there is a frame that says what it will show).
- The fifteen jobs that can come later, such as comments, versions and a command menu.
- Several people over a network. Two windows on one computer work; when two change the same screen in the same
  moment, the later one counts.
- A desktop app, and any language but English.
- Seeing very many screens at once is slow without a graphics card.

## Built with AI

Written by AI coding agents (Claude Code), directed by the maintainer.

## Credits

The frame of the window follows [Tiles](https://github.com/klementine-net/tiles), and with it the shape Notion and
[AFFiNE](https://github.com/toeverything/AFFiNE) gave such tools; comments on a canvas follow
[Penpot](https://github.com/penpot/penpot). Layout only, no code. Icons: [Phosphor](https://phosphoricons.com) (MIT). Fonts: Instrument Sans,
Inter Tight, DM Sans, Fraunces, Space Grotesk (SIL Open Font License), from [Fontsource](https://fontsource.org). The paper is
[Tiptap](https://tiptap.dev) (MIT), menus and hints are [bits-ui](https://bits-ui.com) (MIT).

## Licence

[MIT](LICENSE)
