# Berlin Unified Prayer Times

Independent, open-source research library for Berlin prayer times. Same solar
model, published criteria, and explicit fitted profile across JavaScript /
TypeScript, Swift and Kotlin. **Not an official mosque, MAWAQIT, Diyanet,
ECFR or IGGÖ product.**

## Lookup API

See the [JS/TS](javascript/README.md#lookup-api), [Swift](swift/README.md#lookup-api)
and [Kotlin](kotlin/README.md#lookup-api) examples for `getDay`, `getPrayer`,
`getPrayers` and `getRange`.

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

## Calculation modes

| Mode | Purpose |
|---|---|
| `calculated` | Date-specific solar calculation and high-latitude estimation based on the published European principles. The exact software interpolation is not published; this is an independent approximation. |
| `corrected` | Mathematically reconstructs the six values on every date of the independently downloaded 2027 Berlin mosque calendar. Includes a 2023 solar template, one small shared seasonal ephemeris fit and four linear transition segments. No per-day fixes or table lookup. Restricted to 2027. |

Both return civil times in Europe/Berlin, UTC instants and origin/status for each
prayer. Sunrise is included in the six values, but excluded from the five adhan
events.

## Accuracy, honestly stated

- Separately downloaded Seituna and Arresalah 2027 calendar exports both match
  **2,190/2,190** minute values, 365/365 complete days, when the reconstructed
  mode is fitted to their common table.
- Interleaved holdout: **1,082/1,092 (99.08%)**, fitting coefficients only to
  the remaining 183 dates and using the model structure already derived from
  this dataset. Not an independent future-year validation.
- Unfitted published-criteria mode: **1,996/2,190 (91.14%)** for the same
  calendar. No discrepancy exceeds two minutes.
- The 2028 PDF exports duplicate the 2027 month/day values and clock-change
  schedule, so they are not valid ground truth for a 2028 forecast. The engine
  generates all 366 actual dates, computes DST using IANA time-zone rules and
  refuses the 2027 fitted mode for 2028.
- 100% is reproduction of the published 2027 table, **not** evidence that the
  precise official implementation or future dates have been recovered.

## Repository layout

- [Optional Google Apps Script helper](scripts/google-apps-script/) connects an existing calendar to Alexa via Voice Monkey v3. It runs independently of the libraries.

- [`javascript/`](javascript/README.md) — JavaScript ESM library and TypeScript declarations.
- [`swift/`](swift/README.md) — native Swift package (root manifest supports SwiftPM Git dependencies).
- [`kotlin/`](kotlin/README.md) — Kotlin Multiplatform library.
- `docs/` and `scripts/fit.py` — shared methodology, references, and calibration reproducer.

## JavaScript and TypeScript

From the repository root:
```bash
npm --prefix javascript ci --ignore-scripts
npm --prefix javascript run check
```
The npm package remains marked private until an explicit registry release. For local or Git-checkout installation, import by its package name:

```ts
import { calculateBerlinDay, calculateBerlinYear, ADHAN_PRAYERS } from 'berlin-unified-prayer-times';

const day = calculateBerlinDay('2027-06-21', { mode: 'reconstructed-2027' });
console.log(day.times.isha); // "22:52"
console.log(day.instants.isha); // "2027-06-21T20:52:00.000Z"
const future = calculateBerlinYear(2028); // approximation, not an official timetable
```

## Swift and Kotlin

See [Swift](swift/README.md) and [Kotlin Multiplatform](kotlin/README.md) for native package setup, API and test commands. The shared model specification is `javascript/src/template-profile.json`.
Ports must match the complete year output, not merely their sample dates.

## Reproduce the result with your own calendar

No full third-party reference calendars or PDFs are distributed in this source
package. Obtain lawful copies using the original links in
[Sources](docs/SOURCES.md), transcribe to the documented CSV format and run:

```bash
npm --prefix javascript run verify -- /path/to/seituna-2027.csv 2027 reconstructed-2027
npm --prefix javascript run verify -- /path/to/arresalah-2027.csv 2027 reconstructed-2027
python3 scripts/fit.py /path/to/seituna-2027.csv --profile-out reproduction.json
```

The verify command checks all six cells for every date and fails unless they
all match and the basic clock audit passes. The optional reproducer uses
NumPy and SciPy and regenerates the same global profile; it does not fetch any
API or use private data. If a mosque publishes a different table, preserve its
separate identity and don't silently substitute the fitted schedule.

## Documentation

- [Calculation and reverse-engineering methodology](docs/METHOD.md)
- [Declarations, angle amendment, and source references](docs/SOURCES.md)
- [Benchmark and validation](docs/VALIDATION.md)
- [Cross-language parity](docs/PARITY.md)
- [Arabic overview](README.ar.md)

## License and use

Original software and original documentation: [MIT](LICENSE).
Linked third-party documents and mosque tables retain their respective rights;
the code license does not license or authorize redistribution of that data.
This is a numerical research implementation, not a religious authority; for
actual prayer scheduling or fasting, prefer the current confirmed calendar of
your mosque, verify timing and privacy, and report discrepancies. Basic audit
success alone does not establish source accuracy.
