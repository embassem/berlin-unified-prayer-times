# Validation results (1 January 2027)

## Prior comparison, before full reverse engineering
Source: separate Seituna and Arresalah whole-year 2027 PDFs, identical times.
All rows below compare all six values per day, 2,190 points per mosque.

| Mode | City center | Seituna coordinate | Arresalah coordinate |
|---|---:|---:|---:|
| Previous criteria implementation | 84.93% | 56.67% | 74.38% |
| Previous Berlin fitted approximation | 94.89% | 64.61% | 83.88% |
| MAWAQIT offline SDK 1.7.1, Germany defaults | 6.89% | 6.16% | 6.58% |
| MAWAQIT offline, 18/16°, updated margins, twilight-angle high latitude | 38.77% | 31.92% | 36.62% |

This is a comparison of the public offline MAWAQIT calculator, not with a
mosque's manually supplied MAWAQIT timetable. MAWAQIT defaults for Germany are
MWL, standard Asr, twilight-angle. For the customized comparison the SDK's
one-minute default Dhuhr is compensated with +4 more minutes, not +5.
At mosque coordinates exactness falls because there is one shared city table.

## New reconstruction

| Prayer | Full observed 2027 | Interleaved withheld dates |
|---|---:|---:|
| Fajr | 365/365 | 181/182 |
| Sunrise | 365/365 | 180/182 |
| Dhuhr | 365/365 | 181/182 |
| Asr | 365/365 | 182/182 |
| Maghrib | 365/365 | 179/182 |
| Isha | 365/365 | 179/182 |
| **Total** | **2,190/2,190** | **1,082/1,092** |

The earlier Isha-only specific model achieved held-out 177/182; the shared
solar-state model above replaces that separate experimental correction.
The full-data reconstruction is a calibration, not an independent test.
Withheld evaluation uses fixed model structure informed by overall research.
The two mosque sources match one another, so they are not independent
mathematical ground truths. Proof of future-year generalization is absent.

The new unfitted date-specific mode against the same 2027 calendar achieves
1,996/2,190 (91.14%); 2,186 within one minute and all within two minutes.
It is an independent approximation for actual-year calculation.

## Full 365/366 day verification

`javascript/scripts/verify.mjs` accepts a lawfully acquired full-year CSV:

```
date,fajr,sunrise,dhuhr,asr,maghrib,isha
2027-01-01,06:10,08:10,12:15,13:50,16:09,17:55
```

Use exactly 365 or 366 chronological dates, six local HH:MM entries, no
duplicate dates. Validate source provenance independently. Each date and prayer
is compared, reporting exact counts, maximum absolute minute difference and
individual mismatches. Returns non-zero on any difference or basic clock gate
failure. The provided sample row is illustrative; no annual dataset is shipped.

2028 raw PDFs are unsafe because they preserve the 2027 clock-change dates.
Around March 26–27 their local times are roughly an hour early, October
29–30 roughly an hour late. Feb 29 duplicates Feb 28. A genuine year-specific
published leap-year reference is still missing. Correct 2028 calculation
coverage and UTC/DST transitions do not establish numerical agreement with a
future official local timetable.
