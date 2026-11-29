# Commit message guide (Conventional Commits)

All commits in this repo should follow [Conventional Commits](https://www.conventionalcommits.org/) so that:

- **semantic-release** can decide the next version (patch / minor / major) and write **GitHub Release** notes
- **CI** can validate PR titles (squash-merge → release commit)
- GitHub Release notes stay readable

## Format

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

- **type:** `feat` | `fix` | `docs` | `style` | `refactor` | `perf` | `test` | `chore` | `ci` | `build`
- **scope:** optional (e.g. `deps`, `webmcp`, `release`)
- **description (subject):** short, imperative, no period at end
- **body:** optional — one blank line, then 1–3 lines. Changelog text comes from these messages.

## How version is chosen

| Commit type / content | Release bump |
|-----------------------|--------------|
| `fix:` | **patch** (e.g. 1.0.1 → 1.0.2) |
| `feat:` | **minor** (e.g. 1.0.1 → 1.1.0) |
| `BREAKING CHANGE:` in body, or `feat!:` / `fix!:` | **major** (e.g. 1.0.1 → 2.0.0) |

`chore:`, `docs:`, `style:`, `refactor:`, `perf:`, `test:`, `ci:`, `build:` do **not** trigger a release on their own. `fix:` / `feat:` always do; `BREAKING CHANGE:` always triggers a major.

**Dependabot** uses **fix(deps):** / **fix(deps-dev):** so dependency updates produce patch releases on the pre-release branch.

Examples:

- `fix: abort register when enabled flips to false` → patch
- `feat(schema): derive enums from Select items` → minor
- `feat!: rename WebMcpTool execute property` → major

## Validation

There is **no** local commit hook and **no** Commitizen. Write the message yourself (or let the editor helper do it).

**In CI:** every pull request’s **title** must be conventional. Prefer **squash-merge** so that title becomes the tip commit semantic-release sees.

## Summary

- **Rule:** Conventional Commits (enforced on PR titles).
- **Result:** semantic-release versions and writes the changelog correctly.
