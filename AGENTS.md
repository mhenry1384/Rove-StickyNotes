# Rove StickyNotes

Read and follow the shared rules in [../../dotfiles/AGENTS.md](../../dotfiles/AGENTS.md) first (git, release builds, version bumps, installers, debug builds). This file only has what is specific to this project.

## Release builds

- Version scheme: single integer (`vN`, stored as `N.0.0`), shown in the tray menu's About item. Version files: `src-tauri/tauri.conf.json`, `package.json` (bump with `pnpm version major --no-git-tag-version`), `src-tauri/Cargo.toml`, and the `rove-stickynotes` entry in `src-tauri/Cargo.lock`.
- Build commands: Windows `pnpm build` (exe only); macOS `pnpm tauri build --bundles app`.
- The process is `rove-stickynotes`. Restart it from:
  - Windows: `src-tauri\target\release\rove-stickynotes.exe`
  - macOS: `src-tauri/target/release/bundle/macos/Rove StickyNotes.app`
- To build installers when asked, run `pnpm exec tauri build` (bundling is configured in `src-tauri/tauri.conf.json`).
