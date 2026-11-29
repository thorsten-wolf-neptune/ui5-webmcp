# Release pipeline

How dependency updates and releases are automated in this repo.

---

## In a nutshell

| You do | What happens |
|--------|----------------|
| **Open a PR** | CI runs: PR-title check + type-check + UI5 build + ESLint + UI5 linter + QUnit. If the PR targets `main`, the **stable-release deps guard** also runs. Use [Conventional Commits](COMMITS.md). |
| **Merge to `next`** | **Publish package** workflow runs: **semantic-release** publishes a new pre-release (e.g. `1.0.0-next.1`) to dist-tag **next**, only if there are release-worthy commits since the last tag. |
| **Merge to `main`** | **Publish package** workflow runs (GitHub Environment `production`). Semantic-release publishes the stable version (e.g. `1.0.0`) to dist-tag **latest**, then back-merges into `next`. |
| **Result** | New version on npmjs (`ui5-webmcp`) + **GitHub Release** notes (automatic). No in-repo `CHANGELOG.md` commit and **no GitHub/npm PATs** — OIDC + `GITHUB_TOKEN` only. Related PRs get a **`released on @next`** / **`released`** label. A success **comment** is posted only for stable (`main` → `latest`) so pre-releases do not spam the same PR twice when promoted. |

**To release:** Write conventional commits → open PR → merge. No manual version bump or `npm publish`.

**Where to see what's happening:** **Actions** tab → **Publish package** or **CI**. **Releases** tab shows published versions. On [npmjs.com/package/ui5-webmcp](https://www.npmjs.com/package/ui5-webmcp) check versions and dist-tags.

---

## Visual flow

```mermaid
flowchart TD
    subgraph nextStream["Day-to-day on next (pre-release stream)"]
        A1[Developer commit] --> A2[Push to next]
        A2 --> A3[CI: PR title · build · lint · qunit]
        A3 --> A4[semantic-release]
        A4 -->|release-worthy| A5[Publish dist-tag next]
        A4 -->|docs/chore only| A6[no publish]
    end

    subgraph rel["Stable release on main"]
        B1[PR next → main] --> B2[CI + prerelease-deps-check]
        B2 --> B3[Ruleset: review + merge]
        B3 --> B4[semantic-release → dist-tag latest]
        B4 --> B5[Back-merge main into next]
    end
```

---

## Branches and release streams

- **`main`** — Stable releases → dist-tag **latest**.
- **`next`** — Pre-releases → dist-tag **next**. Dependabot version updates target this branch.

Prefer **squash-merge** into `main` / `next` so the tip commit matches the PR title (CI checks the title; semantic-release reads the merged commit).

---

## Manual workflow runs

| Workflow | What it does | When to use it |
|---|---|---|
| **Publish package** | Runs CI + semantic-release | Re-trigger a stable release on `main` after a CI hiccup. **Ignored for release on `next`** when dispatched manually (push-only pre-releases). |

To re-trigger a failed pre-release on `next`:

```bash
git commit --allow-empty -m "chore: re-trigger release"
git push origin next
```

Skip options in the commit subject: `[skip publish]` (CI only) or `[skip ci]` (skip the whole workflow).

---

## Post-release back-merge

After a stable release on `main`, the **`back-merge`** job merges `main` into `next` (or opens a conflict-resolution PR).

---

## Overview

| What | How |
|------|-----|
| **Dependabot version updates** | Target **next** (`webmcp-types` daily; other npm weekly; Actions weekly) |
| **Dependabot security updates** | Always target **main** (GitHub built-in) |
| **Stable release** | Push to **main** → dist-tag **latest** |
| **Pre-release** | Push to **next** → dist-tag **next** |
| **CI gates** | `ts-typecheck` + `ui5 build` + ESLint + `@ui5/linter` + QUnit matrix (OpenUI5 **1.71 / 1.84 / 1.96 / 1.108 / 1.120 / 1.136 / 1.148**) |
| **Upstream watch** | Weekly Chrome Status / spec / blog drift → Issue (`webmcp-upstream`); adaptations logged in `docs/webmcp-changes.md` |
| **npm publish** | OIDC trusted publishing (`id-token: write`) — no npm PAT |

---

## Tokens and secrets (no npm PATs in CI)

| Secret / token | Use |
|----------------|-----|
| `GITHUB_TOKEN` | semantic-release GitHub (release commit + tag push), back-merge, CI — **not** used for npm auth |
| npm OIDC | Trusted publishing; workflow permission `id-token: write` |

Consumers install from the public npm registry; no auth or `.npmrc` scope mapping is required for `ui5-webmcp`.

The repo commits [`.npmrc`](.npmrc) with `ignore-scripts=true`. CI uses `npm ci --ignore-scripts` except the QUnit job (Puppeteer). See [SECURITY.md](SECURITY.md).

### Published tarball (consumers)

The npm package ships **built library output** plus a **consumer `ui5.yaml`**. Development sources stay in git only.

| Path in package | Content |
|-----------------|---------|
| `ui5.yaml` | Consumer descriptor — `resources.configuration.paths.src: dist/resources` so UI5 CLI treats the package as library `ui5.webmcp` |
| `dist/resources/ui5/webmcp/` | Built UI5 library (`.js`, `-dbg.js`, `.d.ts`, preload, `.library`, `manifest.json`) |
| `dist/index.d.ts` | Package TypeScript entry |
| `LICENSE`, `README.md` | Always included |

Not published: `src/`, `test/`, `ui5-dev.yaml` / `ui5-matrix.yaml` / `ui5-dist.yaml`, `dist/test-resources/` (playgrounds / QUnit), source maps, copied `.ts` under `dist`.

Root `ui5.yaml` is the **published** descriptor (no prepack swap — `.npmrc` has `ignore-scripts=true`). Local develop/build/serve use `--config ui5-dev.yaml`.

Without the packaged `ui5.yaml`, UI5 CLI logs `Module ui5-webmcp neither provides a project nor an extension` and skips the dependency.

### One-time GitHub setup (org / repo admin)

1. **Create branch `next`** from `main` if it does not exist yet.
2. **Environments:** `production` (deployment branch: `main`), `pre-release` (deployment branch: `next`).
3. **Repository ruleset `Protect main`:** PR required (1 review, squash only), required CI checks, no force-push / delete. **Admin** role may bypass. We do **not** use `@semantic-release/git` (would need a PAT/App to push past the ruleset on a user-owned repo). Release notes live on **GitHub Releases**.
4. **Actions permissions:** workflow default `contents: write` + job `id-token: write` for OIDC. **Do not** set `registry-url` on `actions/setup-node` in the release job (breaks OIDC → `EINVALIDNPMTOKEN`). No npm PAT after trusted publisher is configured. No GitHub PAT for releases.

### One-time npm trusted publisher setup (you do this on npmjs.com)

Do this **before** the first real publish. npm expires unused trusted-publisher configs after ~2 days — run a successful OIDC publish within that window.

1. Claim the package name with a one-time interactive bootstrap (OTP login). Package version is **`0.0.0`** so semantic-release can still publish `1.0.0` later:
   ```bash
   npm run build
   npm publish --access public
   ```
2. On the package page → **Trusted Publisher** → **GitHub Actions**:
   - **Organization or user:** `thorsten-wolf-neptune`
   - **Repository:** `ui5-webmcp`
   - **Workflow filename:** `publish.yml` (filename only, not a path)
3. Add **two** trusted publishers if GitHub Environments stay in use:
   - Environment name **`production`** (stable / `main` → `latest`)
   - Environment name **`pre-release`** (GitHub branch **`next`** → npm dist-tag **`next`**)
   - Env names must match `environment:` in `.github/workflows/publish.yml`.
4. Ensure the GitHub repo is **public** so npm provenance is generated automatically.
5. After the first successful OIDC publish: revoke any classic npm access tokens used for bootstrap, and set package Publishing access to disallow long-lived tokens (OIDC Trusted Publisher only). Do not store `NPM_TOKEN` in GitHub Actions secrets.

---

## Stable-release deps guard

A stable release on `main` must not contain pre-release versions in `dependencies`. Enforced by:

1. CI job `prerelease-deps-check` on PRs targeting `main`
2. semantic-release `verifyRelease` via [`scripts/check-prerelease-deps.mjs`](scripts/check-prerelease-deps.mjs)

Runtime `dependencies` is currently empty (UI5 library; consumers bring OpenUI5). The guard remains so future runtime deps cannot slip through as pre-releases. Optional peer `webmcp-types` is types-only for consumers.

---

## What is not published

Root `package.json` `files` is an allow-list. `npm pack` / publish never include `examples/`, `src/`, `test/`, workflows, or other repo tooling. Library build (`ui5 build --config ui5-dev.yaml`) only compiles `src/` → `dist/`. Samples under `examples/` stay in the repository; they are not package contents.

## Consumers

- Install stable: `npm i ui5-webmcp@latest` (or a pinned version).
- Install pre-release: `npm i ui5-webmcp@next`.
- Declare the library in the app `manifest.json` / `ui5.yaml` like any reuse lib (`ui5.webmcp`). For standalone app builds that must embed the lib, add `builder.settings.includeDependency: [ui5.webmcp]`.
- Types: package `"types"` → `dist/index.d.ts`. Optional peer: `webmcp-types`.
- Local proof: `examples/npm-consumer` pins `"ui5-webmcp": "next"` so each install follows the current `next` dist-tag.
