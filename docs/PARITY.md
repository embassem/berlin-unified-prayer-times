# Cross-language parity contract

Canonical serialization: UTF-8 bytes, LF, final newline; header
`date,fajr,sunrise,dhuhr,asr,maghrib,isha`; unquoted chronological ISO date
and six local HH:MM values, in that exact order.

| Year and mode | Days | SHA-256 |
|---|---:|---|
| 2027 reconstructed-2027 | 365 | bc87d2384648f9b9e1c0d037db66753f7a46dfd720b49271083d1fbb210040ef |
| 2027 published-criteria | 365 | bf93cbe540323dbe1c0cfc0bc6d8861acd3de89af421346a34e8140dd0883c1d |
| 2028 published-criteria | 366 | 329afe360ddf7af762c934439bc7b4dd85fd5d4c6a5b3692a93ed3e25677c4a7 |

A second canonical serialization verifies each event's date, prayer, local
HH:mm, UTC instant (seconds, no milliseconds) and status:
`date,prayer,time,instant,status` (UTF-8, LF, final newline).

| Year and mode | Detailed SHA-256 |
|---|---|
| 2027 reconstructed-2027 | fdb31c8fba728e8517a99ab5c91c7f54dbc05e2f784442653feaf089225f1858 |
| 2027 published-criteria | 835d5d9ef6d8518029b3edaf424f61c1b14f3d9b3a6306864423dbffb6664515 |
| 2028 published-criteria | cf3fa2f58ccd90b511211f7b2e041d51d4b3dc2a78359373761d0aff7d05cba2 |

These digests are produced by the JavaScript engine. They are parity tests,
not external accuracy evidence. Reproduction accuracy is separately verified
against source calendar CSVs. No full date-by-date table is redistributed in
the public tree.

JavaScript: `node javascript/scripts/export.mjs 2027 reconstructed-2027 | sha256sum`. Add `--detail` before year for detailed parity.
Native package commands and build results are documented in their READMEs.

## Executed on 1 January 2027

- JS/TS: Node 26.15.1, TypeScript 7.1.2: 1,106 tests passed, declaration
  check passed, and both external 2027 calendars matched 2,190/2,190 each.
- Kotlin Multiplatform: Kotlin 2.5.0, kotlinx-datetime 0.9.1, Gradle 9.9.4,
  JDK 25 LTS (JVM bytecode target 1.8). Four common tests passed on JVM and
  four on macOS ARM64. Both iOS device and simulator targets compiled.
  All three annual and detailed digests agreed with JavaScript (6,576 local
  time, UTC instant and provenance status entries). The JVM external verifier
  independently matched both 2027 CSVs, 2,190/2,190 each, no minute differences.
- Swift: Apple Swift 6.4.4 on arm64 macOS (Xcode 27.3), using both root and nested SwiftPM
  manifests. All five XCTest cases passed, including the separately supplied
  Seituna and Arresalah 2027 calendar comparison (2,190/2,190 each).
  All three annual and detailed CSVs matched the JavaScript SHA-256 digests above exactly
  (6,576 local HH:mm values). Leap-day and time zone tests passed.
  The Swift library also compiled for iOS simulator with Xcode 27.3. Physical iOS/Android device execution is untested.
- CI runs source tests and annual parity checks. Registry publication is a separate release step.
