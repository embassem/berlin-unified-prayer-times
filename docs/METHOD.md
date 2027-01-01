# Method: astronomy, published European criteria, and Berlin reconstruction

## 1. Published principles versus implementation

The 2021 Istanbul international congress approved a religious-night-third
framework for hardship and missing twilight signs. The original declaration
said 18° Fajr and 17° Isha; the follow-up committee subsequently adopted 16°
for Isha (see the committee-member account and updated criteria in SOURCES).
The updated criteria are the baseline.

Geographic reference 52.520° N, 13.375° E is an empirical reference consistent
with the shared Berlin table; it is not asserted to be an officially published
coordinate. Berlin has longitude and latitude differences across districts, but
the two mosque tables agree on every minute despite different locations. This
library intentionally does not generate an individual mosque-specific location
from a city-level profile.

### Ordinary astronomical times

The solar center is evaluated with Meeus/NOAA-style Julian-century equations
for declination δ and equation of time E. Using degrees and minutes:

```
solarTransitUTC = 720 - 4*longitude - E
H(h) = acos((sin(h)-sin(latitude)*sin(δ))/(cos(latitude)*cos(δ)))
morningEventUTC = solarTransitUTC - 4*H(h)
eveningEventUTC = solarTransitUTC + 4*H(h)
hAsr = atan(1/(1+tan(abs(latitude - δ))))
```

Fajr uses h=-18°, Isha -16°, sunrise and sunset -0.833° (apparent horizon
convention), and Asr uses the shadow factor 1. The published allowance
(Temkin) is applied once; sunrise is moved EARLIER by seven minutes, Dhuhr +5,
Asr +4, Maghrib +7, Fajr and Isha zero additional minutes. These buffers
represent practical city-wide safeguards and the Dhuhr post-transit interval;
they are not astronomical changes of the Sun's position. Round the final
unrounded event to the nearest minute, convert UTC to Europe/Berlin once.

### Takdir (summer estimation)

Actual twilight signs disappear or become impractical in high latitudes.
Berlin is above the published 44.5° northern boundary. The last calculable
Fajr provides the ratio of one third of the religious night (sunset to Fajr)
to the ordinary night (sunset to sunrise).

```
ratio = (1440 + Fajr_raw(anchor) - Sunset_raw(anchor))
        / (3 * (1440 + Sunrise_raw(anchor) - Sunset_raw(anchor)))
sunriseAdjusted = Sunrise_raw - 7
sunsetAdjusted = Sunset_raw + 7
nightAdjusted = 1440 + sunriseAdjusted - sunsetAdjusted
Isha = sunsetAdjusted + ratio * nightAdjusted
Fajr = sunriseAdjusted - ratio * (18/16) * nightAdjusted
```

This interpretation of the degree correction and horizon buffers was found by
reverse engineering against the published calendar. It matches the core
summer interval exactly, without fitting the ratio itself. The 2023 solar
template, last visible dawn on May 18, yields ratio
0.17360492771904776. Rounded sunrise and sunset must NOT be used as inputs;
the horizon adjustment is applied before the final rounding. The derived core
matches Fajr on May 17–July 27 (72 dates) and Isha May 20–July 28 (70 dates).

On June 21 the published adjusted Maghrib is 21:40, sunrise 04:36, a
~416-minute ordinary night. The formula adds ~72 minutes to adjusted Maghrib
(Isha 22:52) and subtracts ~81 minutes from adjusted sunrise (Fajr 03:15).
The actual Sun depression around published Isha that day is only about
8.45°, not 16°. The sample is explanatory, not an alternative religious ruling.

The public criteria specify gradual transitions with a 20-minute approach,
but do not uniquely define all date sampling, interpolation and rounding
details. The default `published-criteria` mode calculates the actual year's
last visible dawn and uses a linear interpolation to approximate those
rules. The fitted reconstruction uses the observed phase boundaries and
linear coefficients defined below. Five-hour minimum day/night applies in
other regions per the published criteria; this Berlin-only implementation does
not need that extreme-latitude branch.

## 2. Reverse engineering the published 2027 table

This is **not** a new ephemeris for the year 2027. Prior comparisons showed the
2023 solar phase at UTC midnight matches the reference more closely than the
actual 2027 phase. Separate time-stamped 2028 exports are literally the same
month/day values as 2027, including clock switches. This is strong evidence of
a reusable calendar template, not proof of the generating year or exact
official algorithm.

For all ordinary astronomical phases, keep the same angles and offsets. Fit
two shared smooth Fourier series of order five, one for solar-transit shift in
seconds, one for solar-declination perturbation in arcseconds:

```
P(i, coefficients) = a0 + Σ[k=1..5](a[k]*sin(2πki/365.2422)
                                             + b[k]*cos(2πki/365.2422))
```

Apply them to the *solar state*, not as separate daily or per-prayer offsets.
The largest shared transit shift is 3.199 seconds, and largest declination
shift is 14.783 arcseconds. The largest linearized ordinary-event correction
is 3.964 seconds. The common astronomical fit matches 1,933 normal entries.
These perturbations are numerical calibration terms, not official
astronomical constants. Exact published depression angles remain 18° and 16°.

Core summer is derived from the unperturbed 2023 solar geometry and natural
last-Fajr ratio above. Transitional times are each a **single linear
segment**, not per-day corrections. Let x=(ordinal-start)/(end-start).
The segment time in unrounded UTC minutes is a+b*x.

| Phase | Inclusive dates | a (UTC min) | b (min across period) |
|---|---|---:|---:|
| Fajr spring | Apr 19 – May 16 | 106.3333333333 | -18.0000000000 |
| Fajr core | May 17 – Jul 27 | formula | formula |
| Fajr autumn | Jul 28 – Aug 28 | 98.0833333333 | +18.9444444444 |
| Isha spring | Apr 20 – May 19 | 1209.3846153846 | +20.0769230769 |
| Isha core | May 20 – Jul 28 | formula | formula |
| Isha autumn | Jul 29 – Aug 22 | 1236.6842105263 | -17.6842105263 |

The profile in `javascript/src/template-profile.json` is the source of truth for full
precision. The optimization is linear minimax against half-minute rounding
intervals. A coefficient solution is not necessarily unique: many distinct
astronomical implementations can generate the same rounded timetable.
A successful fit therefore describes an inferred reconstruction only.

## 3. Holdout and deployment

The 2027 model was evaluated as a full-data reconstruction and as an
interleaved holdout: fit coefficients to zero-based even ordinals; evaluate
on odd ordinals. Calendar source selection, 2023 candidate, phase boundaries
and order are already informed by the full calendar; this is a parameter
holdout, **not** an untouched model-development sample. Holdout results are
1,082/1,092 exactly, ten differences of one minute. Full-data fit
2,190/2,190. Port parity hashes cover all 365/366 dates and all six values.

A separately verified calendar for a different year is required to establish
prospective accuracy. Never reuse 2027 transition dates or coefficients for
a different year silently. Calendar lookup for actual scheduling is a
separate datasource, with a DST/date validation gate. Do not treat sunrise,
iqama, Friday prayer time or imsak as additional adhan events.
