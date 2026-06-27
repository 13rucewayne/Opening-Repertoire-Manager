---
name: Expo SDK 54 package versions
description: Specific package versions required for Expo SDK 54 compatibility in this project
---

`expo-file-system` must be `~19.0.23` and `expo-sharing` must be `~14.0.8`.

Installing newer versions (e.g. 56.x) causes Metro bundler to throw "Unable to resolve" errors even though the packages appear in node_modules — the symlink structure confuses Metro.

**Why**: Expo SDK 54 pins compatible package versions; newer major versions break the internal module resolution chain used by Metro.

**How to apply**: Always install these two packages with exact catalog pins. If Metro can't resolve either package, check their versions first before debugging anything else. Run `pnpm add expo-file-system@~19.0.23 expo-sharing@~14.0.8` to fix.
