import {calculateBerlinDay,calculateBerlinYear, type AnnualResult, type Day, type Mode, type Prayer} from 'berlin-unified-prayer-times';
const mode:Mode='reconstructed-2027';
const year:AnnualResult=calculateBerlinYear(2027,{mode});
const day:Day=calculateBerlinDay('2027-06-21',{mode});
const key:Prayer='isha';
const time:string=day.times[key];
const instant:string=year.days[0]!.instants.fajr;
// @ts-expect-error Unsupported mode
calculateBerlinYear(2027,{mode:'official'});
// @ts-expect-error Not a prayer field
day.times.jumua;
void time;void instant;
import {Prayer as P, CalculationMode, getPrayers, type PrayerEvent} from 'berlin-unified-prayer-times';
const events:PrayerEvent[] = getPrayers(day.date,[P.Isha,P.Fajr] as const, CalculationMode.Corrected);
// @ts-expect-error Legacy mode only works with legacy APIs
getPrayers(day.date,[P.Fajr],mode);
void events;
