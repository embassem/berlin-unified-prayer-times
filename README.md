# Berlin Unified Prayer Times

An independent, open-source project for calculating Berlin prayer times using documented European unified criteria, with reproducible calendar validation in JavaScript/TypeScript, Swift and Kotlin.

**Status: infrastructure only.** This initial pull request establishes the build and test toolchain. The prayer-time algorithm, sources, calendar comparison, and cross-language parity tests will be added in subsequent pull requests. No package is published yet, and this is not an official mosque timetable.

## Repository structure

- `src/`, `test/` — JavaScript ESM package and TypeScript declarations.
- `Package.swift`, `swift/` — native Swift package, also importable from the repository root.
- `kotlin/` — Kotlin Multiplatform library scaffold with shared source sets (JVM, macOS ARM64, iOS ARM64 and iOS simulator ARM64).
- `.github/workflows/ci.yml` — pull request and main-branch CI.

## Local checks

```sh
# Node.js 26 LTS (26.15.1 in .nvmrc; CI also checks Node 22/24 compatibility)
npm ci --ignore-scripts
npm run check
npm pack --dry-run --ignore-scripts

# Xcode 27.3 / Swift 6.4
swift test
swift test --package-path swift

# JDK 25 LTS, Gradle 9.9.4, Kotlin Multiplatform 2.5.0
gradle -p kotlin --no-daemon clean jvmTest jvmJar
# Apple Silicon with Xcode 27.3
gradle -p kotlin --no-daemon macosArm64Test compileKotlinIosArm64 compileKotlinIosSimulatorArm64
```

The Kotlin shared source sets are infrastructure only; the existing JVM-oriented calculator will need a platform-neutral port before native numeric parity can be claimed. The iOS CI tasks compile libraries for devices and simulators; they do not run on a physical iPhone. The native Swift package remains independent.

The initial tests are build/import smoke checks only. They are not evidence of prayer-time accuracy. CI does not publish artifacts to package registries.

## License

MIT. See [LICENSE](LICENSE). External source publications, calendars and audio recordings are not included or relicensed.
