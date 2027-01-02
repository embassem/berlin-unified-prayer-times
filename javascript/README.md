# Berlin Unified Prayer Times — JavaScript / TypeScript

Native ES module with typed declarations. Independent Berlin-specific solar calculation, published-criteria approximation, and explicit fitted reproduction of the published 2027 calendar. Not an official timetable. JavaScript and TypeScript share one runtime implementation rather than two copies.

## Lookup API

```ts
import { Prayer, CalculationMode, getDay, getPrayer, getPrayers, getRange,
  getSupportedData, getSupportedPrayers } from 'berlin-unified-prayer-times';
const date = '2027-01-15';
const day = getDay(date);
const dawn = getPrayer(date, Prayer.Fajr, CalculationMode.Corrected);
const pair = getPrayers(date, [Prayer.Isha, Prayer.Fajr]);
const days = getRange(date, '2027-01-17', CalculationMode.Calculated);
const support = getSupportedData();
const prayers = getSupportedPrayers();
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

## Setup

```sh
npm ci --ignore-scripts
npm run check
npm pack --dry-run --ignore-scripts
```

Node 26 LTS is the development version; the CI also checks Node 22 and 24. TypeScript 7.1.2 checks the declarations. The package is marked private until an explicit registry release.

```ts
import { calculateBerlinDay, calculateBerlinYear, ADHAN_PRAYERS } from 'berlin-unified-prayer-times';
const day = calculateBerlinDay('2027-06-21', { mode: 'reconstructed-2027' });
console.log(day.times.isha); // 22:52
const annual = calculateBerlinYear(2028); // actual-year approximation, not an official timetable
```

- `published-criteria` (default): date-specific approximation based on the published European unified criteria.
- `reconstructed-2027`: fitted mathematical reconstruction, reproducing 2,190/2,190 verified 2027 values. Rejects other years. Exact reproduction is not proof of official implementation or future-year accuracy.

All events include local Berlin clock time, UTC instant and provenance status. Sunrise is included in calendar output but not in `ADHAN_PRAYERS`.

Strictly verify a separately obtained local calendar (never commit or bundle it):

```sh
npm run verify -- /path/to/authorized-calendar.csv 2027 reconstructed-2027
```

[Full methodology and sources](https://github.com/embassem/berlin-unified-prayer-times/tree/main/docs) | [Repository](https://github.com/embassem/berlin-unified-prayer-times) | MIT license, which covers original software rather than third-party source calendars.
