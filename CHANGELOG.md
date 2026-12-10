# Changelog

Notable changes to `@staci/discord-jsx-runtime` are recorded here.

## [0.1.0] - 2026-12-09

### Added

- Strict payload validation for required component fields, legal nesting, unique IDs, and Discord component and text limits.
- `RawComponent(...)` as an explicit escape hatch for hand-authored or newer Discord components.
- Runtime tests and TypeScript JSX type tests, including coverage for fragments, conditionals, nested text, messages, and modals.
- Setup, usage, and comparison documentation for raw JSON, Discord.js builders, and JSX.

### Changed

- Reject children on leaf components and invalid component placements instead of silently dropping them.
- Preserve empty strings through fragments and reject multiple children on modal labels.
- Disallow unsupported intrinsic JSX tags such as `<div>`.

