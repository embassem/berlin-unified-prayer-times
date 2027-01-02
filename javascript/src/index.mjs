import profile from './template-profile.json' with {type:'json'};
import {DAY,RAD,LOCATION,TEMKIN,PRAYERS,solar,religiousNightRatio,estimatedTwilight} from './solar.mjs';
export {LOCATION,TEMKIN,PRAYERS};
export const ADHAN_PRAYERS=Object.freeze(PRAYERS.filter(p=>p!=='sunrise'));
export const TEMPLATE_VERSION='berlin-2027-reconstruction-v1';
const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:LOCATION.timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const iso=epoch=>new Date(epoch).toISOString().slice(0,10);
function index(year,md){return (Date.parse(year+'-'+md+'T00:00:00Z')-Date.UTC(year,0,1))/DAY;}
function harmonic(co,i){let v=co[0];for(let j=1;j<co.length;j+=2){const a=2*Math.PI*i/profile.fourierPeriod*((j+1)/2);v+=co[j]*Math.sin(a)+co[j+1]*Math.cos(a);}return v;}
function validateYear(year){if(!Number.isInteger(year)||year<1900||year>2100)throw new RangeError('Supported year: 1900–2100');}
function decorate(epoch,rawValues,modes){
 const date=iso(epoch),times={},instants={};
 for(const k of PRAYERS){
  const v=rawValues[k];if(!Number.isFinite(v))throw new RangeError('Unresolved '+k+' '+date);
  const instant=new Date(epoch+Math.round(v)*60000);
  const f=Object.fromEntries(fmt.formatToParts(instant).map(x=>[x.type,x.value]));
  if(f.year+'-'+f.month+'-'+f.day!==date)throw new RangeError('Invalid local date of '+k);
  times[k]=f.hour+':'+f.minute;instants[k]=instant.toISOString();
 }
 for(let i=1;i<PRAYERS.length;i++)if(instants[PRAYERS[i]]<=instants[PRAYERS[i-1]])throw new RangeError('Event order invalid '+date);
 return {date,times,instants,status:modes};
}
function reconstructionYear(year){
 if(year!==2027)throw new RangeError('Calibrated reconstruction is only verified for published Berlin 2027; use published-criteria for other years.');
 const sourceYear=profile.solarTemplateYear;
 const sourceStart=Date.UTC(sourceYear,0,1);
 const anchor=solar(sourceStart+index(sourceYear,profile.anchor)*DAY);
 const ratio=religiousNightRatio(anchor);
 const days=[];
 for(let i=0;i<365;i++){
  const base=solar(sourceStart+i*DAY);
  const refined=solar(sourceStart+i*DAY,{shiftSeconds:harmonic(profile.solarTimeSecondsCoefficients,i),declinationArcseconds:harmonic(profile.solarDeclinationArcsecondCoefficients,i)});
  const values={},status={};
  for(const k of PRAYERS){
   const region=profile.transitions[k]??{};
   const selected=Object.entries(region).find(([_,seg])=>i>=index(sourceYear,seg.first)&&i<=index(sourceYear,seg.last));
   if(selected){
    const [mode,seg]=selected;
    if(mode==='core'){values[k]=estimatedTwilight(base,ratio,k);status[k]='takdir-derived';}
    else{const lo=index(sourceYear,seg.first),hi=index(sourceYear,seg.last);values[k]=seg.interceptUtcMinutes+seg.changeOverPeriodMinutes*(i-lo)/(hi-lo);status[k]='transition-fit';}
   }else{values[k]=refined[k]===null?null:refined[k]+TEMKIN[k];status[k]='calibrated-astronomical';}
  }
  days.push(decorate(Date.UTC(year,0,1+i),values,status));
 }
 return {year,timeZone:LOCATION.timeZone,mode:'reconstructed-2027',profile:TEMPLATE_VERSION,days,summerRatio:ratio,sourceSolarYear:sourceYear};
}
function criteriaYear(year){
 // Date-specific astronomical approximation of the published principles.
 // Precise day-index selection/interpolation is not given as source code.
 const first=Date.UTC(year,0,1),end=Date.UTC(year+1,0,1),raw=[];
 for(let epoch=first;epoch<end;epoch+=DAY)raw.push(solar(epoch));
 const values=raw.map(r=>Object.fromEntries(PRAYERS.map(k=>[k,r[k]===null?null:r[k]+TEMKIN[k]])));
 const statuses=raw.map(()=>Object.fromEntries(PRAYERS.map(k=>[k,'astronomical'])));
 const missing=raw.flatMap((r,i)=>r.fajr===null?[i]:[]);
 if(!missing.length)throw new RangeError('No Berlin summer missing-Fajr interval; unsupported year');
 const start=missing[0],last=missing.at(-1),ratio=religiousNightRatio(raw[start-1]),transitions={};
 for(const k of ['fajr','isha']){
  const morning=k==='fajr',cap=raw.map(r=>estimatedTwilight(r,ratio,k));
  const before=raw.findLastIndex((r,i)=>i<start&&r[k]!==null&&(morning?r[k]>=cap[start]+20:r[k]<=cap[start]-20));
  const after=raw.findIndex((r,i)=>i>last&&r[k]!==null&&(morning?r[k]>=cap[last]+20:r[k]<=cap[last]-20));
  if(before<0||after<0||before>=start||after<=last)throw new RangeError('No valid twilight transition');
  const left=raw[before][k],right=raw[after][k];
  for(let i=before+1;i<after;i++){
   values[i][k]=i<start?left+(cap[start]-left)*(i-before)/(start-before):i<=last?cap[i]:cap[last]+(right-cap[last])*(i-last)/(after-last);
   statuses[i][k]=i<start||i>last?'transition-estimate':'takdir-estimate';
  }
  transitions[k]=[before,start,last,after].map(i=>iso(first+i*DAY));
 }
 const days=values.map((v,i)=>decorate(first+i*DAY,v,statuses[i]));
 return {year,timeZone:LOCATION.timeZone,mode:'published-criteria',profile:'independent-approximation',days,summerRatio:ratio,transitions};
}
export function calculateBerlinYear(year,{mode='published-criteria'}={}){
 validateYear(year);
 if(mode==='reconstructed-2027')return reconstructionYear(year);
 if(mode==='published-criteria')return criteriaYear(year);
 throw new RangeError('Unknown mode '+mode);
}
export function calculateBerlinDay(date,options={}){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new TypeError('Expected ISO YYYY-MM-DD');
 const row=calculateBerlinYear(Number(date.slice(0,4)),options).days.find(r=>r.date===date);
 if(!row)throw new RangeError('Invalid local date '+date);
 return row;
}
export function parseCalendarCsv(csv,year){
 validateYear(year);
 const [header,...lines]=csv.trim().replace(/^\uFEFF/,'').split(/\r?\n/);
 if(header!=='date,'+PRAYERS.join(','))throw new TypeError('Expected date,fajr,sunrise,dhuhr,asr,maghrib,isha');
 const n=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/DAY;
 if(lines.length!==n)throw new RangeError('Calendar coverage must be exactly '+n+' rows');
 return lines.map((row,i)=>{
  const [date,...values]=row.split(',');
  if(date!==iso(Date.UTC(year,0,1+i))||values.length!==6||values.some(v=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)))throw new RangeError('Invalid row '+row);
  if(values.some((v,i)=>i>0&&v<=values[i-1]))throw new RangeError('Non-monotonic times '+date);
  return {date,times:Object.fromEntries(PRAYERS.map((k,i)=>[k,values[i]]))};
 });
}
export function auditCalendar(reference,year){
 const target=calculateBerlinYear(year).days;
 const failure=[],warnings=[];
 function min(s){const [h,m]=s.split(':').map(Number);return h*60+m;}
 if(reference.length!==target.length)throw new RangeError('Invalid reference length');
 for(const [i,row] of reference.entries()){
  if(row.date!==target[i].date)throw new RangeError('Invalid reference date');
  const delta=min(row.times.dhuhr)-min(target[i].times.dhuhr);
  if(Math.abs(delta)>15)failure.push({date:row.date,kind:'solar-noon/DST-discrepancy',minutes:delta});
  if(i&&PRAYERS.every(k=>row.times[k]===reference[i-1].times[k]))warnings.push({date:row.date,kind:'repeated-six-values'});
 }
 return {passesBasicTimeZoneGate:failure.length===0,failure,warnings};
}

export const Prayer = Object.freeze({
  Fajr: 'fajr', Sunrise: 'sunrise', Dhuhr: 'dhuhr', Asr: 'asr', Maghrib: 'maghrib', Isha: 'isha'
});
export const CalculationMode = Object.freeze({Calculated: 'calculated', Corrected: 'corrected'});
const verifiedProfiles = Object.freeze({2027: TEMPLATE_VERSION});

export function getSupportedPrayers() { return PRAYERS; }
export function getSupportedData() {
  return {prayers: PRAYERS, location: LOCATION, years: {min: 1900, max: 2100},
    modes: Object.values(CalculationMode), verifiedProfiles};
}

function localYear(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || iso(Date.parse(date)) !== date)
    throw new RangeError('Invalid Berlin date');
  const year = Number(date.slice(0, 4));
  validateYear(year);
  return year;
}

export function getRange(start, end, mode) {
  const first = localYear(start), last = localYear(end);
  if (start > end) throw new RangeError('Reversed range');
  if (mode !== undefined && !Object.values(CalculationMode).includes(mode))
    throw new RangeError('Unknown calculation mode');
  if (mode === CalculationMode.Corrected) {
    for (let year = first; year <= last; year++) {
      if (!verifiedProfiles[year]) throw new RangeError('No corrected profile for ' + year);
    }
  }
  const result = [];
  for (let year = first; year <= last; year++) {
    const actual = mode ?? (verifiedProfiles[year] ? CalculationMode.Corrected : CalculationMode.Calculated);
    const annual = calculateBerlinYear(year, {mode: actual === CalculationMode.Corrected ? 'reconstructed-2027' : 'published-criteria'});
    for (const day of annual.days) {
      if (day.date < start || day.date > end) continue;
      result.push(PRAYERS.map(prayer => ({
        date: day.date, prayer, time: day.times[prayer], instant: day.instants[prayer],
        status: day.status[prayer], mode: actual, profile: annual.profile
      })));
    }
  }
  return result;
}

export function getDay(date, mode) { return getRange(date, date, mode)[0]; }
export function getPrayers(date, selected, mode) {
  if (!Array.isArray(selected) || !selected.length || new Set(selected).size !== selected.length ||
      !Array.from(selected).every(p => PRAYERS.includes(p))) throw new RangeError('Expected unique prayers');
  const day = getDay(date, mode);
  return selected.map(p => day[PRAYERS.indexOf(p)]);
}
export function getPrayer(date, prayer, mode) { return getPrayers(date, [prayer], mode)[0]; }
