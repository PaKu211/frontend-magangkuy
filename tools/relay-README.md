# Relay peers: local run and static hosting

The Relay peer graph uses the browser runtime already served by Magangkuy. The two
planning profiles are independent networks (personal 12- and 16-week preferences),
and the employer-evidence coach is a third network. All are marked with the same
Magangkuy Relay publisher brand; they make no academic-policy claims. Static generation
writes under `apps/web/public/relay-peers/`, so it needs no second Worker.

## Generate and run locally

From the project root, regenerate the manifest, links, network and peer directories for
the local origin, then serve the web app on the dedicated port:

```sh
node tools/relay-generate.mjs apps/web/public
pnpm dev
```

Open `http://127.0.0.1:3000/relay`. `allowed_peers` is closed to `http://127.0.0.1:3000`;
each peer also has a closed policy. No credentials are needed for a scripted browser
test; an ordinary real inference session still requires a visitor-selected provider/key.

## Generate files for the existing static staging origin

Set the exact public base URL, including a path prefix if staging publishes the app below
one, and regenerate before the existing static build/publish. This writes static files
only; it does not deploy or change Worker configuration:

```sh
RELAY_PUBLIC_BASE=https://YOUR-STAGING-HOST.example node tools/relay-generate.mjs apps/web/public
```

For a prefix deployment, e.g. `https://YOUR-STAGING-HOST.example/demo`, peer network URLs
include `/demo/relay-peers/...`; `allowed_peers` contains only the host origin. Put these
files at the same origin and under the generated paths. The publisher must serve JSON,
JavaScript modules with usable MIME types and permit
same-origin module imports. The existing host must allow the browser's required static
asset fetches. No second Worker, API route, or production write is needed. Do not set
`allowed_peers` to `*`; the generator derives it from the specified public origin.

The generator defaults to loopback intentionally. Always run it with the intended public
base when preparing a staging build (`pnpm build:demo` generates the staging URLs in dist); verify the resulting public URLs and hosting paths
before publication. The read-only peers have no page actions and require no popup bridge.
Provider inference runs in the visitor's browser on the caller's
selected model/router; the peer host receives public asset GETs, not the visitor key.

## Cross-origin consent

Run `pnpm build` then `pnpm test:relay`. The browser opens the caller on
`localhost` and reads the published graph on `127.0.0.1` only after approval.
Declining must complete the turn without a peer request. The test checks the
actual manifest and graph URLs, Origin, absence of cookies and Authorization,
and a successful execution trace. These are two origins of the same publisher,
not an independent organization or a live inference benchmark. A separate
non-loopback Origin header checks that all six peer JSON files are public
without adding that permission to the API or action script in Vite.

## Checks

```sh
node --test tests/peers.test.mjs
./node_modules/.bin/playwright test -c tools/relay-playwright.config.mjs
```

`tests/peers.e2e.ts` scripts only the browser's chat-completions response locally in
Playwright; it uses no real credential or model call and checks that the peer manifest is
fetched, inference uses the caller's model, and peer asset requests have no Authorization
or Cookie header.
