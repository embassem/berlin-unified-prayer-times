export type Mode='published-criteria'|'reconstructed-2027';
export type Status='astronomical'|'takdir-estimate'|'transition-estimate'|'calibrated-astronomical'|'takdir-derived'|'transition-fit';
export type TimeMap=Record<Prayer,string>;
export interface CalendarRow {date:string;times:TimeMap}
export interface Day extends CalendarRow {instants:TimeMap;status:Record<Prayer,Status>}
export interface AnnualResult {year:number;timeZone:string;mode:Mode;profile:string;days:Day[];summerRatio:number;sourceSolarYear?:number;transitions?:Record<string,string[]>}
export const PRAYERS:readonly Prayer[];
export const ADHAN_PRAYERS:readonly Exclude<Prayer,'sunrise'>[];
export const LOCATION:Readonly<{latitude:number;longitude:number;timeZone:string}>;
export const TEMKIN:Readonly<Record<Prayer,number>>;
export const TEMPLATE_VERSION:string;
export function calculateBerlinYear(year:number,options?:{mode?:Mode}):AnnualResult;
export function calculateBerlinDay(date:string,options?:{mode?:Mode}):Day;
export function parseCalendarCsv(csv:string,year:number):CalendarRow[];
export function auditCalendar(rows:CalendarRow[],year:number):{passesBasicTimeZoneGate:boolean;failure:Array<{date:string;kind:string;minutes:number}>;warnings:Array<{date:string;kind:string}>};

export const Prayer: Readonly<{
  Fajr:'fajr'; Sunrise:'sunrise'; Dhuhr:'dhuhr'; Asr:'asr'; Maghrib:'maghrib'; Isha:'isha'
}>;
export type Prayer = typeof Prayer[keyof typeof Prayer];
export const CalculationMode: Readonly<{Calculated:'calculated'; Corrected:'corrected'}>;
export type CalculationMode = typeof CalculationMode[keyof typeof CalculationMode];
export interface PrayerEvent {
  date:string; prayer:Prayer; time:string; instant:string; status:Status; mode:CalculationMode; profile:string
}
export interface SupportedData {
  prayers:readonly Prayer[]; location:typeof LOCATION; years:{min:number; max:number};
  modes:CalculationMode[]; verifiedProfiles:Readonly<Partial<Record<number,string>>>
}
export function getSupportedPrayers():readonly Prayer[];
export function getSupportedData():SupportedData;
export function getDay(date:string, mode?:CalculationMode):PrayerEvent[];
export function getPrayer(date:string, prayer:Prayer, mode?:CalculationMode):PrayerEvent;
export function getPrayers(date:string, selected:readonly Prayer[], mode?:CalculationMode):PrayerEvent[];
export function getRange(start:string, end:string, mode?:CalculationMode):PrayerEvent[][];
