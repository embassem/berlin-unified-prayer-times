import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {calculateBerlinYear,calculateBerlinDay,PRAYERS,ADHAN_PRAYERS,parseCalendarCsv,auditCalendar} from '../src/index.mjs';
const plans=[
 [2027,'reconstructed-2027',365,'bc87d2384648f9b9e1c0d037db66753f7a46dfd720b49271083d1fbb210040ef'],
 [2027,'published-criteria',365,'bf93cbe540323dbe1c0cfc0bc6d8861acd3de89af421346a34e8140dd0883c1d'],
 [2028,'published-criteria',366,'329afe360ddf7af762c934439bc7b4dd85fd5d4c6a5b3692a93ed3e25677c4a7']
];
const detailedHashes={
 '2027 reconstructed-2027':'fdb31c8fba728e8517a99ab5c91c7f54dbc05e2f784442653feaf089225f1858',
 '2027 published-criteria':'835d5d9ef6d8518029b3edaf424f61c1b14f3d9b3a6306864423dbffb6664515',
 '2028 published-criteria':'cf3fa2f58ccd90b511211f7b2e041d51d4b3dc2a78359373761d0aff7d05cba2'
};
const formatter=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const local=iso=>Object.fromEntries(formatter.formatToParts(new Date(iso)).map(p=>[p.type,p.value]));
for(const [year,mode,count,hash]of plans){
 const result=calculateBerlinYear(year,{mode});
 test(year+' '+mode+' coverage',()=>assert.equal(result.days.length,count));
 for(const [i,row] of result.days.entries()){
  test(mode+' '+row.date+' six values',()=>{
   assert.equal(row.date,new Date(Date.UTC(year,0,1+i)).toISOString().slice(0,10));
   for(const [j,key]of PRAYERS.entries()){
    const parts=local(row.instants[key]);
    assert.match(row.times[key],/^([01]\d|2[0-3]):[0-5]\d$/);
    assert.equal(parts.year+'-'+parts.month+'-'+parts.day,row.date,key);
    assert.equal(parts.hour+':'+parts.minute,row.times[key],key);
    if(j)assert.ok(row.instants[key]>row.instants[PRAYERS[j-1]]);
    assert.ok(row.status[key]);
   }
  });
 }
 test(year+' '+mode+' parity digest (not external accuracy evidence)',()=>{
  const text='date,'+PRAYERS.join(',')+'\n'+result.days.map(row=>[row.date,...PRAYERS.map(k=>row.times[k])].join(',')).join('\n')+'\n';
  assert.equal(createHash('sha256').update(text).digest('hex'),hash);
  const detail='date,prayer,time,instant,status\n'+result.days.flatMap(row=>PRAYERS.map(key=>[row.date,key,row.times[key],row.instants[key].replace(/\.000Z$/,'Z'),row.status[key]].join(','))).join('\n')+'\n';
  assert.equal(createHash('sha256').update(detail).digest('hex'),detailedHashes[year+' '+mode]);
  assert.equal(auditCalendar(parseCalendarCsv(text,year),year).passesBasicTimeZoneGate,true);
 });
}
test('real leap day and refusal of extrapolated fitted template',()=>{
 assert.equal(calculateBerlinDay('2028-02-29').date,'2028-02-29');
 assert.throws(()=>calculateBerlinDay('2027-02-29'));
 assert.throws(()=>calculateBerlinYear(2028,{mode:'reconstructed-2027'}));
});
test('two actual civil DST transitions in each year',()=>{
 for(const [date,offset] of [['2027-03-27',60],['2027-03-28',120],['2027-10-30',120],['2027-10-31',60],['2028-03-25',60],['2028-03-26',120],['2028-10-28',120],['2028-10-29',60]]){
  const row=calculateBerlinDay(date);
  for(const key of PRAYERS)assert.equal(Date.parse(date+'T'+row.times[key]+':00Z')-Date.parse(row.instants[key]),offset*60000);
 }
});
test('2027 reference examples and no sixth adhan',()=>{
 assert.deepEqual(calculateBerlinDay('2027-01-01',{mode:'reconstructed-2027'}).times,{fajr:'06:10',sunrise:'08:10',dhuhr:'12:15',asr:'13:50',maghrib:'16:09',isha:'17:55'});
 assert.deepEqual(calculateBerlinDay('2027-06-21',{mode:'reconstructed-2027'}).times,{fajr:'03:15',sunrise:'04:36',dhuhr:'13:13',asr:'17:37',maghrib:'21:40',isha:'22:52'});
 assert.equal(ADHAN_PRAYERS.length,5);assert.ok(!ADHAN_PRAYERS.includes('sunrise'));
});
test('stale DST calendar audit detects exactly one shifted date',()=>{
 const rows=calculateBerlinYear(2028).days.map(r=>({date:r.date,times:{...r.times}}));
 const row=rows.find(r=>r.date==='2028-03-26');
 const hour=Number(row.times.dhuhr.slice(0,2))-1;
 row.times.dhuhr=String(hour).padStart(2,'0')+row.times.dhuhr.slice(2);
 assert.equal(auditCalendar(rows,2028).passesBasicTimeZoneGate,false);
});
