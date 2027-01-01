// Offline verification against a user-supplied, lawfully obtained CSV.
// No source calendar data is bundled or fetched.
import fs from 'node:fs';
import {PRAYERS,calculateBerlinYear,parseCalendarCsv,auditCalendar} from '../src/index.mjs';
const file=process.argv[2],year=Number(process.argv[3]??2027),mode=process.argv[4]??'reconstructed-2027';
if(!file){console.error('Usage: npm run verify -- path/to/calendar.csv [year] [mode]');process.exit(2);}
const ref=parseCalendarCsv(fs.readFileSync(file,'utf8'),year),actual=calculateBerlinYear(year,{mode}).days;
const stats=Object.fromEntries(PRAYERS.map(k=>[k,{exact:0,withinOne:0,total:0,maxDiffMinutes:0}]));
const mismatches=[];
const min=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
for(let i=0;i<ref.length;i++)for(const p of PRAYERS){
 const d=min(actual[i].times[p])-min(ref[i].times[p]),st=stats[p];
 st.total++;st.exact+=Number(d===0);st.withinOne+=Number(Math.abs(d)<=1);st.maxDiffMinutes=Math.max(st.maxDiffMinutes,Math.abs(d));
 if(d)mismatches.push({date:ref[i].date,prayer:p,actual:actual[i].times[p],expected:ref[i].times[p],differenceMinutes:d});
}
const exact=Object.values(stats).reduce((a,b)=>a+b.exact,0),total=ref.length*6;
const audit=auditCalendar(ref,year);
console.log(JSON.stringify({mode,year,exact,total,exactPercentage:100*exact/total,perPrayer:stats,calendarAudit:audit,mismatches},null,2));
if(exact!==total||!audit.passesBasicTimeZoneGate)process.exitCode=1;
