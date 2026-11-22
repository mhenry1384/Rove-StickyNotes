# Agent Instructions

## Git

Commit and push all changes directly to `main`, not a feature branch, unless the user says otherwise. The user often builds on a Mac by pulling the source, so changes need to be pushed to reach it.

## Release builds

Every time you do a release build, on Windows or macOS:

1. **If there are uncommitted changes** (check `git status --porcelain`), **increment the version number** before building. If the working tree is clean, keep the current version and build without bumping, which is the normal case after pulling the source onto a Mac. The version is a simple integer (5, 6, 7, ...). Because npm and Cargo require semver, the files store it as `N.0.0` (e.g. `5.0.0`) and the About menu item shows only the major number. Bump to the next integer (e.g. `5.0.0` → `6.0.0`) unless told otherwise, and keep these in sync:
   - `src-tauri/tauri.conf.json` (`version`, shown in the tray menu's About item)
   - `package.json` (`version`)
   - `src-tauri/Cargo.toml` (`[package] version`)
   - `src-tauri/Cargo.lock` (the `version` of the `rove-stickynotes` package)

   Bump `package.json` by running `pnpm version major --no-git-tag-version`.

   **Before building, whether or not you bumped, confirm all the files above show the same version.** If a lockfile is behind on a clean tree, correct it to match without bumping the version, and commit it.
2. **If the app is already running, stop it** before building, without asking:
   - Windows:
     ```powershell
     Stop-Process -Name rove-stickynotes -Force -ErrorAction SilentlyContinue
     ```
   - macOS:
     ```sh
     pkill -x rove-stickynotes
     ```
3. **Do the build**:
   - Windows: `pnpm build` (exe only)
   - macOS: `pnpm tauri build --bundles app` (app bundle only, no DMG)
4. **Restart the app** after a successful build, if you stopped it in step 2:
   - Windows:
     ```powershell
     Start-Process "src-tauri\target\release\rove-stickynotes.exe"
     ```
   - macOS:
     ```sh
     open "src-tauri/target/release/bundle/macos/Rove StickyNotes.app"
     ```

## Installers

Never create an installer (MSI, NSIS, DMG, etc.) unless explicitly asked. To build installers when asked, run `pnpm exec tauri build` (bundling is configured in `src-tauri/tauri.conf.json`).

## Debug Builds

- Don't build debug versions (`pnpm tauri dev`, `cargo build`, `cargo run`, or anything else that
  writes to `src-tauri/target/debug/`) unless the user explicitly asks for one, or you need a debug
  build to track down an issue. Use release builds otherwise.
