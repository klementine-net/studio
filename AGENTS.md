# Agents: Klementine Studio

This is about working on Studio's code. Read README.md and DESIGN.md first. DESIGN.md is binding: a decision that changes is changed there in the
same step.

- **This repository is public** (`klementine-net/studio`), MIT licensed. Everything committed here is published: no local paths, nothing private and no
  person's name in code, docs or commit messages (the copyright holder's stands in the licence, `package.json` and nowhere else). A release, a deploy and a
  change to the repository's settings are the maintainer's own steps.
- **The docs read as a published project:** what is, in the present tense, with what is not built said plainly; openly built with AI. Never write that a person
  tried what an agent tried. Another tool is credited once, in the README's Credits, and is never the measure of a part.
- **No chat and no model.** Studio is used by the agent somebody already has, over MCP (`/mcp`). What a person says in the window is a comment.
- **Two hands, one set of acts.** A change goes through `Studio` (`src/lib/core/studio.ts`), whoever makes it. Never give the person's window or the
  agents' tools something the other can't do. What isn't on the canvas goes from a window to the server as the name of a method (`ACTS` in `live.ts`).
- **The core has no browser and no Svelte.** Node runs its tests as they are (`.ts` in imports). What a window knows (where a
  thing stands, a picture) stays in `src/lib/canvas`.
- **No free values on a screen.** Space in `STEPS`, colour in roles, sizes in `ROLES`. When something can't be said, a step, a role
  or a part is missing: add it for all, never a number for one.
- **One story in the registry.** Nora and Jonas live in Lindenstrasse 12 and use Homebook for free; Mia is invited. Two ways never contradict
  each other, and every screen is reached from another one (`tests/registry.test.ts` walks through a whole app).
- **The registry is the product.** A job needs at most three ways, different in _when to take them_. A way brings its rules and everything the job covers.
- **A refusal teaches.** `Refused` has a stable code and says what to write instead; it is what an agent learns Studio from. A tool's description and
  `HOW` stay under 2,048 characters, where Claude Code cuts them.
- **Ink is the person, orange is the agent.** Nothing else in the window is orange, except Klementine's face on Home.
- **What an agent writes is text.** Never render it as HTML: a page goes through the paper (`paper.svelte`), everything else through Svelte.
- **Motion** as in DESIGN.md, and measured: record opacity and position per frame. `data-by` on the page's root says whether a key or a hand was last.
- **Nothing from outside at run time.** No font, icon, picture or script from the network. A new dependency needs a reason.
- Look at every change in the browser, light and dark, before it is called done. One act of the person is one step of undo. After a change to the tools,
  let an agent design something with nothing but them, and read what it found hard.
- English only so far; German follows before a first release.
- Checks: `pnpm lint`, `pnpm check`, `pnpm test`, `pnpm build` (CI runs all four). Commits: `<gitmoji> <type>(<scope>): <subject>`.
