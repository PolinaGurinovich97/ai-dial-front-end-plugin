# Page designs for the plan

How to design an application's pages so that the user can judge a picture and another session can build it. The same script renders the pages as they are, a prototype, and a finished step.

[render-pages.mjs](../scripts/render-pages.mjs) serves a checkout with its own Vite (or the server its page set starts, such as Rspress) and answers the API from a stub, so no BFF, Core or identity provider is needed. The pages and the stub of an application are its page set. The plugin ships one for DIAL Chat (`scripts/apps/ai-dial-chat.mjs`, picked by the checkout's package name); `--list --ui <checkout>` prints its pages. For any other application, write one first, into the plan's `design/page-set.mjs`, and pass it with `--app` ([Add an application](#add-an-application)).

## 1. Settle what the pages must show

Write down, in one line each, the assumptions about the product that the layout depends on, and check them in the docs or with the user **before drawing**. The stub's data is invented and will happily confirm a wrong idea: a first draft once grouped dev, UAT and production on one page because the stub had all three, while each environment really runs its own instance of the application.

Read the plan's existing `design/README.md`. An approved direction is the base; a new direction needs the user's request. When the design comes from a designer (an HTML prototype, Figma, a picture), skip steps 3 and 4: copy it into `design/`, render the current pages as in step 2, and compare.

## 2. Render the pages as they are

Use a temporary worktree of the default branch, never the user's checkout, which may be on another branch or hold an older kit:

```sh
git fetch -q origin
git worktree add --detach <scratchpad>/ui origin/HEAD
(cd <scratchpad>/ui && npm ci --no-audit --no-fund --ignore-scripts)
node <skill-dir>/scripts/render-pages.mjs --ui <scratchpad>/ui --out <scratchpad>/before --sheet
```

The script needs `playwright-core`. It takes it from the checkout, then from `--playwright <folder>`, then from the directory it runs in. An application created with `/dial-frontend:create-app` has Playwright already. For one that does not, pass `--playwright`: a sibling checkout that has it (DIAL Chat does), or a folder prepared with `npm install --prefix <folder> --no-save --ignore-scripts playwright-core`. Each `playwright-core` version starts its own Chromium build; when that build is not installed, the script says so and names the folder to install it from.

Look at `_sheet.png`, then at single pages. Note two lists separately:

- **bugs**: something is broken today (squeezed text, a misplaced link). They become their own step, which does not wait for the redesign;
- **weak spots**: what makes the page hard to read or dull. Each one is evidence for a step, with the file it comes from.

The script exits with 1 when a page failed, called something the stub does not answer, threw, or scrolls sideways. It exits with 2 before rendering anything when it is used wrongly (an unknown page, theme or option, a width that is not a number of pixels), when Chromium does not start, or when the checkout's installed UI kit differs from its lockfile. Fix the cause or say which page is missing. A new route, a new API call or a renamed button needs a change in the application's page set.

## 3. Prototype on the real kit

Change the code in the worktree. It is throwaway: English texts, loose types and no tests are fine. Not fine:

- a component, color, font or shadow that the kit and the theme do not have (check the repository's UI rules in `.claude/rules/` and the installed kit's types);
- copying the look of somebody else's product;
- promises that the application cannot keep, such as "live" for something it only stored.

Start with one page, show it to yourself in light and dark, and continue when it works. Keep shared parts (decoration, value display, cards) in one file, so that the pages stay consistent.

## 4. Render the set

Every page in light and dark, the main pages on a phone, and the empty, error and success states:

```sh
node <skill-dir>/scripts/render-pages.mjs --ui <scratchpad>/ui --out <scratchpad>/after --themes light,dark --sheet
node <skill-dir>/scripts/render-pages.mjs --ui <scratchpad>/ui --out <scratchpad>/after --pages <main pages> --widths 390
```

Look at all of them before showing any. Usual faults: text over decoration, a pill shape around wrapped content, two columns that do not stack, a color that disappears in dark.

## 5. Put the result into `design/`

- PNG files named `<page>-<light|dark|phone>.png`, without `_sheet.png`. Reduce them to 256 colors when a tool for it is at hand (Pillow: `quantize(256)`); 46 pictures then take about 1.6 MB.
- `prototype.patch`: `git -C <scratchpad>/ui add -N . && git -C <scratchpad>/ui diff`, with the commit it applies to.
- `README.md`: what it was made from and when; that the content is invented; a table page → light, dark, phone, step; the idea in a few sentences; rules for all steps; what stays as it is and why; the user's approval with its date, once given.

Check that every picture is in the table and every link resolves. No real names, hosts or content in a picture.

## 6. Turn it into steps

- One prompt per page or group of pages that can ship together, plus one for shared states and motion at the end, and one for the bugs at the start. Order them by shared parts: the step that creates a part comes first.
- Each prompt names its pictures, the problem with the evidence from step 2, the scope, what must be kept (states, access rules, focus, announcements), and how to check it by rendering.
- The direction is an open decision until the user approves the pictures. Nothing is approved by silence.
- OpenSpec artifacts and code describe the design in their own words and never link the plan's `design/`.
- A drawing does not prove behavior, contrast, keyboard use or a host frame. List them as not checked.

Afterwards remove the worktree: `git worktree remove --force <scratchpad>/ui`.

## Compare a finished step with its design

Render the step's branch with the same script and put each page next to its picture in `design/`. Report differences as intended or not; the design is a direction, so a better solution in the code wins when it is explained.

## Add an application

A page set is a module passed with `--app <file>`. Keep it in the plan folder (`design/page-set.mjs`), which is git-excluded, not in the application's tracked source: it describes invented data for pictures, not behavior. Without `--app`, the script looks for `scripts/apps/<name>.mjs` in this skill, where `<name>` is the `name` in the checkout's `package.json`; only DIAL Chat's lives there, because the plugin is public and ships nothing about private applications. Start from that one.

```js
export const options = {}; // optional extra options (parseArgs format), not named like the script's own

export default async function define({
  ui,
  args,
  json,
  text,
  notFound,
  importFromUi,
}) {
  return {
    vite: 'vite.config.ts', // the Vite config, relative to the checkout
    prime: '/', // optional page visited first, for data that a page takes from another
    now: '2026-12-17T10:00:00Z', // optional fixed clock, for pages that show "today"
    env: {}, // optional VITE_* values, set before Vite starts
    pages: {
      start: { url: '/' },
      login: { url: '/login', set: { signedOut: true }, prime: false },
      review: {
        url: '/edit',
        act: (page) => page.getByRole('button', { name: 'Review' }).click(),
      },
    },
    // `state` starts as the page's `set` and lives for one page; `*` is one path segment, `**` the rest.
    routes: (state) => ({
      'GET /api/v1/auth/me': () =>
        state.signedOut ? json({}, 401) : json({ sub: 'user' }),
      'GET /api/v1/items/*': (url) =>
        json({ id: url.pathname.split('/').at(-1) }),
    }),
    // optional: serve({ port, spawnServer }) instead of Vite, for example
    //   spawnServer({ command: join(ui, 'node_modules/.bin/rspress'), args: ['dev', '--port', String(port)] }),
    // isApi(url) (default: paths under /api/), external(url) for other origins
    // (an answer, or undefined to block), themeStorageKey (default "theme"), init(theme)
  };
}
```

How to write one:

`act(page, { theme, width, phone })` runs after the page settled; the second argument lets an action differ on a phone. The browser asks for reduced motion, so script-driven animations end at once; a page that still differs between runs needs a fixed clock, a seeded `Math.random` in `init`, or both.

1. Read the router, the API clients and the BFF calls the shell makes before it shows anything (auth, client configuration, themes). Answer those first and render the start page; the script names every call it did not answer, and `--log` prints every request it saw, including blocked ones to other origins.
2. Add pages one at a time, with the states a designer needs: empty, error, signed out, a dialog or panel open, and a phone width for the main pages.
3. Invent the content: plausible English, no real people, hosts (`example.com`, `dial.invalid`), emails or tokens. Keep it consistent across pages (a list and its details show the same items).
4. Actions use the English accessible names of buttons. Say so in the file's header: a renamed button fails the page.
5. Done when every page renders in light and dark with exit code 0, and each picture shows real content, not a spinner or an error.
