export type Prayer='fajr'|'sunrise'|'dhuhr'|'asr'|'maghrib'|'isha';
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
