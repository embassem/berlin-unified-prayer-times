const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(__dirname+'/AthanScheduler.gs','utf8');
const UTC = t => Date.parse(t);
const event=(title,time,allDay=false)=>({getTitle:()=>title,getStartTime:()=>new Date(UTC(time)),isAllDayEvent:()=>allDay});
function harness(start='2027-01-02T05:10:00Z') {
 let now=UTC(start), events=[], requests=[], calendarReads=0, triggers=[], errored=false, transportError=false, logs=[], lockAvailable=true;
 const store={ATHAN_CALENDAR_ID:'prayers@example.invalid',VM_API_TOKEN:'FAKE_TOKEN',VM_FAJR_TRIGGER_ID:'fajr-id',VM_REGULAR_TRIGGER_ID:'regular-id'};
 const props={getProperties:()=>({...store}),getProperty:k=>store[k]??null,setProperty:(k,v)=>{store[k]=String(v);},setProperties:o=>Object.assign(store,o)};
 class MockDate extends Date {static now(){return now;}}
 const getResponse=(code,data)=>({getResponseCode:()=>code,getContentText:()=>JSON.stringify(data)});
 const context=vm.createContext({
  Date:MockDate, console:{log:s=>logs.push(s),warn:s=>logs.push(s)},
  PropertiesService:{getScriptProperties:()=>props},
  LockService:{getScriptLock:()=>({tryLock:()=>lockAvailable,releaseLock:()=>{}})},
  CalendarApp:{getCalendarById:id=>id===store.ATHAN_CALENDAR_ID?{getEvents:(from,to)=>{calendarReads++;return events.filter(e=>e.getStartTime()>=from && e.getStartTime()<=to)}}:null},
  Utilities:{formatDate:(d,z,f)=>{
    if(f==='yyyy-MM-dd'){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);return ['year','month','day'].map(x=>parts.find(p=>p.type===x).value).join('-');}
    return new Intl.DateTimeFormat('en-GB',{timeZone:z,dateStyle:'short',timeStyle:'medium'}).format(d);
  }},
  ScriptApp:{getProjectTriggers:()=>[...triggers],deleteTrigger:t=>{triggers=triggers.filter(x=>x!==t)},newTrigger:name=>({timeBased:()=>({everyMinutes:n=>({create:()=>{triggers.push({getHandlerFunction:()=>name,n});}})})})},
  UrlFetchApp:{fetch:(url,opt)=>{
    requests.push({url,opt});
    if (url.endsWith('/devices')) return getResponse(200,{success:true,data:[{id:'fajr-id',name:'Fajr',capability:'routines'},{id:'regular-id',name:'Regular',capability:'routines'}]});
    if (url.endsWith('/usage')) return getResponse(200,{success:true,data:{plan:'free',used:10,limit:200,remaining:190,periodEnd:'2027-02-01'}});
    if (transportError) throw Error('private data should not be logged');
    if (errored) return getResponse(500,{error:'ALEXA_TRIGGER_FAILED',secret:'private data'});
    return getResponse(200,{success:true,data:'OK'});
  }}
 });
 vm.runInContext(source,context);
 const run=fn=>vm.runInContext(fn+'()',context);
 const val=expr=>vm.runInContext(expr,context);
 const schedule=(list)=>{events=list;};
 const advance=(t)=>{now=UTC(t);};
 const arm=()=>{run('install');run('activate');};
 const sends=()=>requests.filter(r=>r.url.endsWith('/trigger'));
 return {run,val,store,schedule,advance,arm,sends,requests,logs,reads:()=>calendarReads,triggers:()=>triggers,setError:v=>errored=v,setTransport:v=>transportError=v,setLock:v=>lockAvailable=v};
}
test('installation and activation never sends, pauses by default, installs one timer',()=>{
 const h=harness();h.schedule([event('Fajr','2027-01-02T05:11:00Z')]);
 h.run('athanTick');assert.equal(h.requests.length,0);
 h.run('install');h.run('install');assert.equal(h.triggers().length,1);assert.equal(h.store.ATHAN_ENABLED,'false');
 h.run('athanTick');assert.equal(h.sends().length,0);
 h.run('activate');assert.equal(h.store.ATHAN_ENABLED,'true');assert.equal(h.sends().length,0);
});
test('exact routing, no sunrise/unrelated/all-day, no early playback or replay',()=>{
 const h=harness();h.schedule([event('Fajr','2027-01-02T05:11:00Z'),event('Sunrise','2027-01-02T05:12:00Z'),event('Zuhr','2027-01-02T05:13:00Z'),event('Asr','2027-01-02T05:14:00Z',true),event('Meeting','2027-01-02T05:15:00Z')]);h.arm();
 h.advance('2027-01-02T05:10:59Z');h.run('athanTick');assert.equal(h.sends().length,0);
 h.advance('2027-01-02T05:11:20Z');h.run('athanTick');h.run('athanTick');assert.equal(h.sends().length,1);
 assert.equal(JSON.parse(h.sends()[0].opt.payload).device,'fajr-id');
 h.advance('2027-01-02T05:13:25Z');h.run('athanTick');
 assert.deepEqual(h.sends().map(r=>JSON.parse(r.opt.payload).device),['fajr-id','regular-id']);
 h.advance('2027-01-02T05:15:50Z');h.run('athanTick');assert.equal(h.sends().length,2);
 assert.equal(h.sends()[0].opt.headers.Authorization,'Bearer FAKE_TOKEN');
 assert.equal(h.sends()[0].opt.followRedirects,false);
 assert.equal(h.sends()[0].url,'https://api-v3.voicemonkey.io/trigger');
 assert.ok(!JSON.stringify(h.logs).includes('FAKE_TOKEN'));
});
test('duplicate imported events collapse; conflicting times fail closed',()=>{
 const h=harness();h.schedule([event('Fajr','2027-01-02T05:11:00Z'),event('Fajr','2027-01-02T05:11:00Z'),event('Dhuhr','2027-01-02T05:14:00Z'),event('Zuhr','2027-01-02T05:15:00Z')]);h.arm();
 h.advance('2027-01-02T05:11:05Z');h.run('athanTick');assert.equal(h.sends().length,1);
 h.advance('2027-01-02T05:14:05Z');h.run('athanTick');h.advance('2027-01-02T05:15:05Z');h.run('athanTick');assert.equal(h.sends().length,1);
 assert.ok(h.logs.some(s=>s.includes('Conflicting')));
});
test('rescheduling a cached event before its start prevents stale send',()=>{
 const h=harness();h.schedule([event('Fajr','2027-01-02T05:11:00Z')]);h.arm();
 h.schedule([event('Fajr','2027-01-02T05:12:00Z')]);
 h.advance('2027-01-02T05:11:05Z');h.run('athanTick');assert.equal(h.sends().length,0);
 h.advance('2027-01-02T05:12:05Z');h.run('athanTick');assert.equal(h.sends().length,1);
});
test('calendar is not polled every minute when no prayer is due',()=>{
 const h=harness();h.schedule([event('Fajr','2027-01-02T06:00:00Z')]);h.arm();const initial=h.reads();
 for(let i=11;i<=14;i++){h.advance('2027-01-02T05:'+i+':00Z');h.run('athanTick');}
 assert.equal(h.reads(),initial);
 h.advance('2027-01-02T05:15:00Z');h.run('athanTick');assert.equal(h.reads(),initial+1);
});
test('max lateness and activation boundary prevent a stale adhan',()=>{
 const h=harness();h.schedule([event('Fajr','2027-01-02T05:09:00Z'),event('Dhuhr','2027-01-02T05:11:00Z'),event('Asr','2027-01-02T08:30:00Z')]);h.arm();
 h.advance('2027-01-02T05:10:30Z');h.run('athanTick');assert.equal(h.sends().length,0);
 h.advance('2027-01-02T05:14:01Z');h.run('athanTick');assert.equal(h.sends().length,0);
});
test('timeout/uncertain and upstream failure are not retried; ledger persisted',()=>{
 for(const failure of ['network','http']){
  const h=harness();h.schedule([event('Fajr','2027-01-02T05:11:00Z')]);h.arm();
  if(failure==='network')h.setTransport(true);else h.setError(true);
  h.advance('2027-01-02T05:11:20Z');assert.throws(()=>h.run('athanTick'),/no automatic retry/);
  assert.equal(h.sends().length,1);assert.ok(h.store.ATHAN_LEDGER_V1.includes('failed-or-uncertain'));
  h.setTransport(false);h.setError(false);h.run('athanTick');assert.equal(h.sends().length,1);
  assert.ok(!JSON.stringify(h.logs).includes('private data'));
 }
});
test('concurrent lock, pause and restart; previous ledger remains',()=>{
 const h=harness();h.schedule([event('Fajr','2027-01-02T05:11:00Z'),event('Asr','2027-01-02T05:12:00Z')]);h.arm();
 h.advance('2027-01-02T05:11:05Z');h.setLock(false);h.run('athanTick');assert.equal(h.sends().length,0);
 h.setLock(true);h.run('athanTick');assert.equal(h.sends().length,1);
 h.run('stop');assert.equal(h.triggers().length,0);h.advance('2027-01-02T05:12:05Z');h.run('athanTick');assert.equal(h.sends().length,1);
 assert.ok(h.store.ATHAN_LEDGER_V1.includes('Fajr'));
});
test('DST instant and logical local day: Berlin start/end of summertime',()=>{
 const h=harness('2027-03-28T00:00:00Z');
 assert.equal(h.val("berlinDate_(Date.parse('2027-03-27T23:15:00Z'))"),'2027-03-28');
 assert.equal(h.val("berlinDate_(Date.parse('2027-10-30T22:15:00Z'))"),'2027-10-31');
 h.schedule([event('Fajr','2027-03-28T02:37:00Z')]);h.arm();
 h.advance('2027-03-28T02:36:59Z');h.run('athanTick');assert.equal(h.sends().length,0);
 h.advance('2027-03-28T02:37:01Z');h.run('athanTick');assert.equal(h.sends().length,1);
});
test('read-only helpers do not send or modify calendar',()=>{
 const h=harness();h.schedule([event('Fajr','2027-01-02T05:11:00Z')]);
 h.run('preview');h.run('listVoiceMonkeyRoutineDevices');h.run('voiceMonkeyUsage');assert.equal(h.sends().length,0);
 assert.ok(h.logs.some(s=>s.includes('190')));
 assert.ok(!JSON.stringify(h.logs).includes('FAKE_TOKEN'));
});
test('title allowlist rejects decorated or inherited keys',()=>{
 const h=harness();
 assert.equal(h.val("prayerFromTitle_('  ZUHR ')"),'Dhuhr');
 for(const name of ['Sunrise','Fajr reminder','constructor','__proto__','Pray Isha later'])assert.equal(h.val('prayerFromTitle_('+JSON.stringify(name)+')'),null);
});
