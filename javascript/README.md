# Berlin Unified Prayer Times — JavaScript / TypeScript

Native ES module with typed declarations. Independent Berlin-specific solar calculation, published-criteria approximation, and explicit fitted reproduction of the published 2027 calendar. Not an official timetable. JavaScript and TypeScript share one runtime implementation rather than two copies.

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
