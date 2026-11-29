# Security

## Reporting a vulnerability

Please open a **private** security advisory on GitHub (Security → Advisories → New draft advisory), or email the maintainer listed in `package.json`. Do not file public issues for undisclosed vulnerabilities.

## Supply-chain defaults

| Control | How |
|---------|-----|
| No install scripts by default | Committed [`.npmrc`](.npmrc) sets `ignore-scripts=true` |
| Locked installs | `package-lock.json` + `npm ci` in CI |
| Scripted installs only where required | QUnit job uses `npm ci --ignore-scripts=false` for Puppeteer / UI5 tooling |
| Narrow publish surface | `package.json` `files` allow-list only (`dist/`, `ui5.yaml`, `LICENSE`, `README`, logo). `examples/`, `src/`, tests, and CI never ship |
| Public npm + OIDC | Trusted publishing (`id-token: write`); no npm PAT in CI. Classic npm tokens should be revoked once OIDC is configured; disallow long-lived tokens in package settings |
| Dependency updates | Dependabot (security → `main`; version updates → `next`) |
| WebMCP types | Keep [`webmcp-types`](https://www.npmjs.com/package/webmcp-types) on latest (daily Dependabot) |

## Local development

Default `npm ci` skips lifecycle scripts. For local QUnit / Puppeteer:

```bash
npm ci --ignore-scripts=false
```

## Consumer installs

`ui5-webmcp` has **no** `preinstall` / `postinstall` / `prepare` publish scripts. Consumers may keep `ignore-scripts=true` safely.
