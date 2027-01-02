# Kotlin Multiplatform

Native Kotlin Multiplatform implementation of the independent Berlin prayer-time calculator. One shared `commonMain` calculation and typed calendar API is compiled for JVM (including Android consumers), macOS arm64, iOS arm64 and iOS simulator arm64. No external API requests or stored daily calendar table. The `kotlinx-datetime` library (0.9.1) supplies portable civil dates, times and IANA time-zone conversion, and the public UTC timestamps use `kotlin.time.Instant`.

The calculation uses the shared `../javascript/src/template-profile.json` coefficients; `TemplateProfile.kt` mirrors those constants while parity tests verify the results for every day. See the [repository README](../README.md) and [documentation](../docs/) for provenance, limitations and the published criteria.

- `PUBLISHED_CRITERIA` is the date-specific astronomical approximation for the requested Berlin year. It is the legacy default.
- `RECONSTRUCTED_2027` is the separately calibrated reproduction of the published 2027 timetable. It explicitly rejects all other years.
- Five adhan events and six calendar events (including sunrise) are distinct. All times are rounded once, and the Berlin IANA time zone determines the offset, including DST on the actual date.

## Lookup API

```kotlin
import kotlinx.datetime.LocalDate
import org.berlinprayertimes.*

val date = LocalDate(2027, 1, 15)
val day = BerlinPrayerTimes.getDay(date)
val dawn = BerlinPrayerTimes.getPrayer(date, Prayer.FAJR, CalculationMode.CORRECTED)
val pair = BerlinPrayerTimes.getPrayers(date, listOf(Prayer.ISHA, Prayer.FAJR))
val days = BerlinPrayerTimes.getRange(date, LocalDate(2027, 1, 17), CalculationMode.CALCULATED)
val support = BerlinPrayerTimes.getSupportedData()
val prayers = BerlinPrayerTimes.getSupportedPrayers()
```

Each day is an ordered list of six events including sunrise. Each event carries
`date`, `prayer`, Berlin local `time`, UTC `instant`, `status`, effective `mode` and
`profile`. For example, corrected Fajr on 2027-01-15 is 06:07 (05:07 UTC).
Selections preserve caller order and reject empty lists, duplicates and unknown
values. Ranges return one list per day in chronological order, including both
endpoints, with one calculation per year. Use valid Gregorian Berlin dates
(YYYY-MM-DD or Kotlin LocalDate) in 1900–2100. Reversed ranges fail.

Omit the final mode to use **corrected** for verified years and **calculated**
elsewhere, independently per year. Explicit corrected requests fail before
calculation if any year lacks a profile. `getSupportedPrayers()` lists selectors.
`getSupportedData()` reports the Berlin coordinates, Europe/Berlin zone, years,
modes and `verifiedProfiles` mapping 2027 to `berlin-2027-reconstruction-v1`.
That fit matched both published tables exactly. It cannot predict later tables.
Calculated is approximate (91.14% exact in 2027, maximum difference two minutes).

Legacy day/year calls still default to calculated. Older names
`published-criteria` and `reconstructed-2027` correspond to `calculated` and
`corrected` respectively. Swift accepts old spellings but emits the new raw
values. JavaScript and Kotlin retain their legacy Mode for old calls.

## Usage

```kotlin
import org.berlinprayertimes.BerlinPrayerTimes
import org.berlinprayertimes.Mode
import org.berlinprayertimes.Prayer
import kotlinx.datetime.LocalDate

val day = BerlinPrayerTimes.calculateBerlinDay(
    LocalDate(2027, 6, 21),
    Mode.RECONSTRUCTED_2027
)
println(day.times.getValue(Prayer.ISHA))     // 22:52 (local Berlin)
println(day.instants.getValue(Prayer.ISHA)) // 2027-06-21T20:52:00Z

val calendar = BerlinPrayerTimes.calculateBerlinYear(2028) // 366 days; approximation
```

The API exposes `kotlinx.datetime.LocalTime`, `kotlin.time.Instant`, `kotlinx.datetime.LocalDate`, and per-prayer `Status`. Gradle uses JDK 25; JVM bytecode targets Java 8. Android consumers can use the JVM artifact; see [kotlinx-datetime setup instructions](https://github.com/Kotlin/kotlinx-datetime#using-in-your-projects) for Android configuration, including desugaring where needed. Apple target artifacts are Kotlin/Native libraries for consumption from Kotlin multiplatform projects; the repository also supplies a separate Swift package. The library has not been validated on Android devices or physical iOS devices.

## Build and verification

With JDK 25 and Gradle 9.9.4 installed, from this directory:

```sh
gradle jvmTest
# On an Apple Silicon Mac with Xcode:
gradle macosArm64Test compileKotlinIosArm64 compileKotlinIosSimulatorArm64
```

Common tests cover 365-/366-day completeness, DST boundaries, invalid dates, ordered instants, duplicate or stale calendar rows, and all three annual and detailed SHA-256 digests (6,576 local times, UTC instants and status values). On 1 January 2027 all four common tests passed on JVM and macOS ARM64, both iOS targets compiled, and the JVM verifier matched each separately supplied 2027 mosque calendar (2,190/2,190, maximum error zero).

File-based verification is intentionally JVM-only. With a lawfully obtained, separately stored CSV in `date,fajr,sunrise,dhuhr,asr,maghrib,isha` format:

```sh
gradle verifyCalendar -Preference=/path/to/calendar.csv -Pyear=2027 -Pmode=reconstructed-2027
gradle -q emitCalendar -Pyear=2027 -Pmode=reconstructed-2027
gradle -q emitCalendarDetail -Pyear=2028 -Pmode=published-criteria
```

The strict verification command exits unsuccessfully if the model differs at any minute or if the source fails the basic time-zone audit. It never silently patches a source timetable. No third-party calendar files are distributed in this module.

### Annual parity

Normalized LF annual CSV outputs match the JavaScript fixture digests:

| Year and mode | Values compared | SHA-256 |
| --- | ---: | --- |
| 2027 reconstructed | 2,190 | `bc87d2384648f9b9e1c0d037db66753f7a46dfd720b49271083d1fbb210040ef` |
| 2027 criteria | 2,190 | `bf93cbe540323dbe1c0cfc0bc6d8861acd3de89af421346a34e8140dd0883c1d` |
| 2028 criteria | 2,196 | `329afe360ddf7af762c934439bc7b4dd85fd5d4c6a5b3692a93ed3e25677c4a7` |

This verifies parity of the implementations, not independent future-year agreement with published mosque schedules. The exact 2027 mode is calibrated against the source timetable, not proof of an official calculation formula.

Licensed under the repository's [MIT license](../LICENSE). No publication to Maven Central is implied.
