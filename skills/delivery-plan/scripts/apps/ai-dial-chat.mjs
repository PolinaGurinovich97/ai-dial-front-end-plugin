/*
 * DIAL Chat's pages for render-pages.mjs (app `apps/chat`, served by its own
 * `vite.config.mts`, which aliases every `libs/*` package to its source, so no
 * library build is needed). The stub answers the BFF calls that the shell, the
 * chat, the catalog and the file manager make: the session, client and user
 * configuration, the theme catalog, deployments, conversations and files.
 * Colors and logos come from the themes repository when it is there.
 *
 * Boot: `public/boot-prefetch.js` requests `/api/v1/auth/me`,
 * `/api/v1/client-config?appId=ai-dial-chat` and `/api/v1/user-config` from
 * the page head; `/api/v1/themes` paints the theme stored under `theme`.
 *
 * The page actions use the English accessible names. When the UI renames one,
 * the page is reported as failed: change the name here.
 */
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

/* Relative paths are resolved from the directory the script runs in. */
export const options = {
  'themes-dir': {
    type: 'string',
    default: '../ai-dial-chat-themes/static',
  },
};

const BUCKET = 'render-bucket';
const NOW = Date.parse('2026-12-17T12:00:00.000Z');
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

/* ---- invented content ---- */

const MODELS = [
  [
    'general-model',
    'General Model',
    'A balanced model for everyday questions, writing and analysis.',
  ],
  [
    'reasoning-model',
    'Reasoning Model',
    'Thinks step by step before it answers. Best for math, code and planning.',
  ],
  ['fast-model', 'Fast Model', 'Short, quick answers at a low cost.'],
  [
    'vision-model',
    'Vision Model',
    'Reads images and documents and answers questions about them.',
  ],
];
const AGENTS = [
  [
    'travel-planner',
    'Travel Planner',
    'Plans trips, compares routes and keeps the budget in view.',
  ],
  [
    'data-analyst',
    'Data Analyst',
    'Explores spreadsheets, finds trends and draws charts.',
  ],
  [
    'meeting-notes',
    'Meeting Notes',
    'Turns a transcript into decisions, owners and next steps.',
  ],
  [
    'code-reviewer',
    'Code Reviewer',
    'Reviews a diff and explains what to change and why.',
  ],
];
/* Installed deployments are the favorites of the catalog and the picker. */
const FAVORITES = [
  'general-model',
  'reasoning-model',
  'travel-planner',
  'data-analyst',
];

const deployment = ([id, displayName, description], type, index) => ({
  id,
  displayName,
  description,
  type,
  interfaces: ['chat_completion'],
  displayVersion: type === 'model' ? '2.1' : '1.0',
  isFeatured: index < 2,
  updatedAt: NOW - (index + 1) * DAY,
  createdAt: NOW - (index + 30) * DAY,
  features: { systemPrompt: true, temperature: true },
  topics: type === 'model' ? ['General'] : ['Productivity'],
  provider: type === 'model' ? 'Example AI' : undefined,
  modelKinds: type === 'model' ? { chatCompletion: true } : undefined,
  isInstalled: FAVORITES.includes(id),
  owner: 'DIAL',
});
const DEPLOYMENTS = [
  ...MODELS.map((item, index) => deployment(item, 'model', index)),
  ...AGENTS.map((item, index) => deployment(item, 'application', index)),
];

/* Title, age and model. Each one holds the messages below. */
const CONVERSATIONS = [
  ['Weekend trip to the coast', 2 * HOUR, 'travel-planner'],
  ['Quarterly sales summary', 5 * HOUR, 'data-analyst'],
  ['Retro notes for the release', DAY + HOUR, 'meeting-notes'],
  ['Explain database indexes', 3 * DAY, 'general-model'],
  ['Gift ideas for a colleague', 9 * DAY, 'general-model'],
  ['Refactor the payment form', 20 * DAY, 'code-reviewer'],
];
/* The list id is `conversations/<bucket>/<name>`, the request path without the prefix. */
const conversationPath = (title) => `${BUCKET}/${title}`;
const conversationUrl = (title) =>
  `/conversations/${encodeURIComponent(BUCKET)}/${encodeURIComponent(title)}`;

const MESSAGES = [
  [
    'user',
    'Plan a two-day weekend trip to the coast for two people. We like walking and seafood, and we travel by train.',
  ],
  [
    'assistant',
    `Here is a relaxed plan that keeps travel short and leaves time for the sea.

**Saturday**

1. Take the 08:10 train and arrive before 10:00.
2. Walk the cliff path to the lighthouse (about 6 km, mostly flat).
3. Lunch at the harbour: grilled fish and a green salad.
4. Check in, rest, then watch the sunset from the pier.

**Sunday**

1. Breakfast at the market hall.
2. Visit the maritime museum; it opens at 10:00.
3. Take the 16:40 train home.

| Item | Estimate for two |
| --- | --- |
| Train tickets | 120 |
| Hotel, one night | 180 |
| Meals | 140 |
| **Total** | **440** |

Would you like a rainy-day alternative for Saturday afternoon?`,
  ],
  ['user', 'Yes, please. And suggest a place for dinner on Saturday.'],
  [
    'assistant',
    `If it rains, swap the cliff walk for the **aquarium** next to the station: it takes about two hours and the café upstairs looks over the bay.

For dinner, book a table at a small seafood restaurant in the old town. Ask for a window seat and try the catch of the day. Reserve for 19:30, after the sunset.`,
  ],
];

const conversation = ([title, age, model]) => ({
  id: conversationPath(title),
  folderId: BUCKET,
  name: title,
  model: { id: model },
  prompt: '',
  temperature: 1,
  messages: MESSAGES.map(([role, content], index) => ({
    id: `message-${index + 1}`,
    role,
    content,
    timestamp: new Date(NOW - age - HOUR + index * 60000).toISOString(),
    deploymentId: role === 'assistant' ? model : undefined,
  })),
  lastActivityDate: NOW - age,
  updatedAt: NOW - age,
  selectedAddons: [],
  assistantModelId: model,
  /* Named already, so the page does not watch for a generated title. */
  llmNamingDone: true,
});

/* Name, node type, age and size of the root of "My files". */
const FILES = [
  ['Reports', 'folder', 3 * DAY],
  ['Design assets', 'folder', 6 * DAY],
  ['Travel', 'folder', 12 * DAY],
  ['Quarterly sales.xlsx', 'item', 5 * HOUR, 48200],
  ['Release retro.md', 'item', DAY + HOUR, 6100],
  ['Product roadmap 2027.pdf', 'item', 2 * DAY, 1830000],
  ['Team photo.png', 'item', 8 * DAY, 2400000],
  ['Interview transcript.txt', 'item', 15 * DAY, 32000],
];

/* As the BFF normalizes a Core listing (`normalize-file-item.ts`). */
const fileList = (path) => ({
  bucket: BUCKET,
  path,
  items: path
    ? []
    : FILES.map(([name, nodeType, age, size]) => {
        const isFolder = nodeType === 'folder';
        const url = `files/${BUCKET}/${encodeURIComponent(name)}${isFolder ? '/' : ''}`;
        return {
          name,
          path: url,
          folderId: isFolder ? `${BUCKET}:${url}` : `${BUCKET}:`,
          nodeType,
          bucket: BUCKET,
          url,
          updatedAt: NOW - age,
          ...(size ? { contentLength: size } : {}),
          permissions: ['READ', 'WRITE', 'SHARE'],
          author: 'Alex Morgan',
        };
      }),
});
const noFiles = (bucket) => ({ bucket, path: '', items: [] });

/* The BFF's `images` allowlist (`theme-catalog.normalizer.ts`). */
const IMAGE_KEYS = {
  'chat-logo-light': 'chatLogoLight',
  'chat-logo-dark': 'chatLogoDark',
  'chat-favicon': 'chatFavicon',
  'chat-welcome-icon': 'chatWelcomeIcon',
  'default-addon': 'defaultAddon',
  'default-model': 'defaultModel',
  favicon: 'favicon',
};
const IMAGE_TYPES = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

export default async function define({ args, json, text, notFound }) {
  /* The themes repository's legacy file, mapped as the BFF maps it. */
  const themesDir = resolve(args['themes-dir']);
  const themesFile = join(themesDir, 'config.json');
  const legacy = existsSync(themesFile)
    ? JSON.parse(readFileSync(themesFile, 'utf8'))
    : undefined;
  if (!legacy) console.warn('No themes configuration: only built-in colors.');
  const catalog = {
    themes: (
      legacy?.themes ?? [
        { id: 'light', displayName: 'Light', colors: {} },
        { id: 'dark', displayName: 'Dark', colors: {} },
      ]
    ).map(({ id, displayName, colors }) => ({ id, displayName, colors })),
    images: Object.fromEntries(
      Object.entries(IMAGE_KEYS)
        .filter(([key]) => legacy?.images?.[key])
        .map(([key, target]) => [target, legacy.images[key]]),
    ),
  };
  /* Logos and the favicon: `GET /api/themes/icon?iconName=<file>`. */
  const themeIcon = (url) => {
    const name = url.searchParams.get('iconName') ?? '';
    const file = join(themesDir, name);
    return /^[\w.-]+$/.test(name) && existsSync(file)
      ? {
          status: 200,
          contentType: IMAGE_TYPES[extname(name)] ?? 'application/octet-stream',
          body: readFileSync(file),
        }
      : notFound();
  };

  /* `set` changes what the stub answers. */
  const routes = (state) => ({
    'GET /api/v1/auth/me': () =>
      state.signedOut
        ? json({ statusCode: 401 }, 401)
        : json(
            {
              sub: 'render-user',
              providerId: 'keycloak',
              claims: { name: 'Alex Morgan', email: 'alex.morgan@example.com' },
              bucket: BUCKET,
              isAdmin: false,
            },
            200,
            { 'X-CSRF-Token': 'render-pages' },
          ),
    'GET /api/v1/auth/providers': () =>
      json([
        { id: 'keycloak', label: 'Company account' },
        { id: 'azure-ad', label: 'Microsoft' },
      ]),
    /* Polled for a new build; the same id keeps the reload banner away. */
    'GET /api/health': () =>
      json({ status: 'ok', version: '0.0.0', buildId: 'render-pages' }),
    'GET /api/v1/client-config': () =>
      json({
        appId: 'ai-dial-chat',
        features: {},
        config: {
          /* No celebration, announcement or onboarding tour over the page. */
          activeEventId: '',
          celebrationsEnabledByDefault: false,
          announcements: [],
          onboardingHints: [],
          appVersion: '0.0.0',
          asrModelId: '',
          transcribeSizeLimitBytes: 0,
          defaultDeploymentId: 'general-model',
          fileManagerTabs: ['all', 'my_files', 'shared', 'organization'],
          overlayEnabled: false,
          overlayAllowedOrigins: [],
          /* null: the compiled-in default set of UI features. */
          enabledUiFeatures: null,
          footerHtmlMessage: '',
          customVisualizers: [],
          applicationVisualizers: {},
          customVariables: {},
          publicationFilterSources: [],
          additionalContentLocales: [],
          maxAttachmentFileSizeBytes: 512 * 1024 * 1024,
          usageLimitsWarningThresholdPercent: 80,
          spendingLimitsMode: 'off',
          celebrationDelivery: {
            mode: 'bundled',
            revision: 'render-pages',
            externalScenes: [],
            externalEvents: [],
          },
          projectContextFileMaxBytes: 10 * 1024 * 1024,
          projectContextTotalMaxBytes: 50 * 1024 * 1024,
          projectContextAllowedExtensions: ['.md', '.txt', '.pdf'],
          catalogCreationPermissions: {
            allowedTypes: [
              'custom-app',
              'schema-app',
              'toolset',
              'prompt',
              'skill',
            ],
            restrictedSchemaIds: [],
          },
          modelCatalogAvailable: false,
        },
      }),
    'GET /api/v1/user-config': () =>
      json({
        version: 1,
        conversations: { pinnedIds: [] },
        projects: { pinnedIds: [] },
        toolsets: { installed: [] },
        deployments: { installed: FAVORITES, selectedId: 'general-model' },
        prompts: { installed: [] },
        skills: { installed: [] },
      }),
    'GET /api/v1/themes': () => json(catalog),
    'GET /api/themes/icon': themeIcon,
    'GET /api/v1/user/budgets': () =>
      json({ autoBudgetSelection: true, budgetMandatory: false, budgets: [] }),
    'GET /api/v1/user/usage': () => json({ deployments: {} }),

    'GET /api/v1/deployments': () => json({ deployments: DEPLOYMENTS }),
    /* No deployment here has a configuration schema; the BFF answers 404. */
    'GET /api/v1/deployments/*/configuration': () => notFound(),
    'GET /api/v1/deployments/*/details': (url) => {
      const id = decodeURIComponent(url.pathname.split('/').at(-2));
      const found = DEPLOYMENTS.find((item) => item.id === id);
      if (!found) return notFound();
      return json(
        found.type === 'model'
          ? {
              id,
              type: 'model',
              modelDetails: {
                provider: 'Example AI',
                lifecycleStatus: 'generally-available',
                limits: { maxTotalTokens: 128000, maxCompletionTokens: 8192 },
                features: { systemPrompt: true, temperature: true },
              },
            }
          : {
              id,
              type: 'application',
              applicationDetails: { displayName: found.displayName },
            },
      );
    },
    'GET /api/v1/deployments/*/usage': () => json({}),
    'GET /api/v1/application-schemas': () => json({ schemas: [] }),
    'GET /api/v1/toolsets': () => json({ data: [] }),
    'GET /api/v1/skills/catalog': () =>
      json({ skills: [], sharedWithMe: [], publicSkills: [] }),
    'GET /api/v1/prompts': () =>
      json({ prompts: [], folders: [], sharedWithMe: [] }),

    'GET /api/v1/conversations/list': () =>
      json({
        items: state.noConversations
          ? []
          : CONVERSATIONS.map(([title, age]) => ({
              id: `conversations/${conversationPath(title)}`,
              title,
              createdAt: NOW - age - HOUR,
              updatedAt: NOW - age,
              sharedWithMe: false,
              publishedWithMe: false,
              isPinned: false,
              isReadonly: false,
              isScheduledTask: false,
            })),
      }),
    'GET /api/v1/conversations': (url) => {
      const path = url.searchParams.get('path');
      const found = CONVERSATIONS.find(
        ([title]) => conversationPath(title) === path,
      );
      return found ? json(conversation(found)) : notFound();
    },
    /* Server-sent title updates: the stream ends at once. */
    'POST /api/v1/conversations/watch': () => text('', 'text/event-stream'),

    'GET /api/v1/files/list': (url) =>
      json(fileList(url.searchParams.get('path') ?? '')),
    'GET /api/v1/files/shared': () => json(noFiles(BUCKET)),
    'GET /api/v1/files/shared-by-me': () => json(noFiles(BUCKET)),
    'GET /api/v1/files/public': () => json(noFiles('public')),
  });

  /* ---- pages ---- */

  const pages = {
    home: { url: '/' },
    'home-empty': { url: '/', set: { noConversations: true } },
    'model-picker': {
      url: '/',
      act: (page) =>
        page
          .getByRole('button', { name: /Select model/ })
          .first()
          .click(),
    },
    conversation: { url: conversationUrl(CONVERSATIONS[0][0]) },
    /* A link to a deleted chat: the start page with an error notification. */
    'conversation-missing': { url: conversationUrl('Deleted conversation') },
    catalog: { url: '/catalog' },
    files: { url: '/files' },
    settings: { url: '/settings' },
    login: { url: '/login', set: { signedOut: true } },
    'not-found': { url: '/nowhere' },
  };

  return {
    vite: 'apps/chat/vite.config.mts',
    /* The greeting ("Afternoon") and the relative dates follow this clock. */
    now: NOW,
    pages,
    routes,
  };
}
