# Berlin Unified Prayer Times

An independent, open-source project for calculating Berlin prayer times using documented European unified criteria, with reproducible calendar validation in JavaScript/TypeScript, Swift and Kotlin.

**Status: infrastructure only.** This initial pull request establishes the build and test toolchain. The prayer-time algorithm, sources, calendar comparison, and cross-language parity tests will be added in subsequent pull requests. No package is published yet, and this is not an official mosque timetable.

## Repository structure

- `src/`, `test/` — JavaScript ESM package and TypeScript declarations.
- `Package.swift`, `swift/` — native Swift package, also importable from the repository root.
- `kotlin/` — Kotlin/JVM library build.
- `.github/workflows/ci.yml` — pull request and main-branch CI.

## Local checks

```sh
# Node.js 22+ (CI also tests Node 24)
npm ci --ignore-scripts
npm run check
npm pack --dry-run --ignore-scripts

# Swift 5.9+
swift test
swift test --package-path swift

# JDK 17, Gradle 9.9.4
gradle -p kotlin --no-daemon clean build
```

The initial tests are build/import smoke checks only. They are not evidence of prayer-time accuracy. CI does not publish artifacts to package registries.

## License

MIT. See [LICENSE](LICENSE). External source publications, calendars and audio recordings are not included or relicensed.
