/**
 * Google Calendar -> Voice Monkey v3 -> existing Alexa routines.
 * Private standalone Apps Script project. No secrets in code; configure Script Properties.
 * Routine dispatch requires installation and activation. Setup can make read-only requests.
 */
const ATHAN = Object.freeze({
  zone: 'Europe/Berlin',
  pollMinutes: 1,
  refreshMs: 5 * 60 * 1000,
  maxLateMs: 3 * 60 * 1000,
  lookAheadMs: 36 * 60 * 60 * 1000,
  ledgerRetentionMs: 4 * 24 * 60 * 60 * 1000,
  endpoint: 'https://api-v3.voicemonkey.io',
  handler: 'athanTick',
  props: Object.freeze({
    calendar: 'ATHAN_CALENDAR_ID', token: 'VM_API_TOKEN',
    fajr: 'VM_FAJR_TRIGGER_ID', regular: 'VM_REGULAR_TRIGGER_ID',
    enabled: 'ATHAN_ENABLED', since: 'ATHAN_ACTIVE_SINCE',
    cache: 'ATHAN_CACHE_V1', ledger: 'ATHAN_LEDGER_V1'
  })
});

function prayerFromTitle_(title) {
  const name = String(title || '').trim().toLowerCase().replace(/\s+/g,' ');
  const prayer = {
    fajr: 'Fajr', 'الفجر': 'Fajr',
    zuhr: 'Dhuhr', dhuhr: 'Dhuhr', 'الظهر': 'Dhuhr',
    asr: 'Asr', 'العصر': 'Asr',
    maghrib: 'Maghrib', 'المغرب': 'Maghrib',
    isha: 'Isha', 'العشاء': 'Isha'
  };
  return Object.prototype.hasOwnProperty.call(prayer,name) ? prayer[name] : null;
}

function readConfig_(p) {
  const v = p.getProperties();
  const required = ['calendar','token','fajr','regular'];
  for (const k of required) {
    if (!String(v[ATHAN.props[k]] || '').trim()) throw new Error('Missing Script Property: ' + ATHAN.props[k]);
  }
  const c = {calendar: v[ATHAN.props.calendar].trim(), token: v[ATHAN.props.token].trim(),
    fajr: v[ATHAN.props.fajr].trim(), regular: v[ATHAN.props.regular].trim()};
  for (const id of [c.fajr,c.regular]) {
    if (!/^[A-Za-z0-9._-]+$/.test(id)) throw new Error('Use exactly one Voice Monkey device ID per prayer type.');
  }
  return c;
}

function berlinDate_(ms) {
  return Utilities.formatDate(new Date(ms), ATHAN.zone, 'yyyy-MM-dd');
}
function displayTime_(ms) {
  return Utilities.formatDate(new Date(ms), ATHAN.zone, 'yyyy-MM-dd HH:mm:ss z');
}
function jsonProperty_(p, key, fallback) {
  const raw = p.getProperty(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch (_) { throw new Error('Invalid stored scheduler state: ' + key); }
}

function collectEvents_(events) {
  // Lock logical prayer/date rather than Google event ID: double-imported ICS events cannot play twice.
  // Conflicting event times on one date fail closed until the calendar is corrected.
  const groups = new Map();
  for (const e of events) {
    if (e.isAllDayEvent()) continue;
    const prayer = prayerFromTitle_(e.getTitle());
    if (!prayer) continue;  // Sunrise and every unrelated event are excluded.
    const ms = e.getStartTime().getTime();
    if (!Number.isFinite(ms)) continue;
    const key = berlinDate_(ms) + ':' + prayer;
    if (!groups.has(key)) groups.set(key,{key,prayer,times:new Set()});
    groups.get(key).times.add(ms);
  }
  const schedule=[]; const conflicts=[];
  for (const g of groups.values()) {
    if (g.times.size !== 1) { conflicts.push({key:g.key, times:[...g.times].sort((a,b)=>a-b)}); continue; }
    schedule.push({key:g.key,prayer:g.prayer,startMs:[...g.times][0]});
  }
  schedule.sort((a,b)=>a.startMs-b.startMs || a.key.localeCompare(b.key));
  return {schedule,conflicts};
}

function fetchSchedule_(c, nowMs) {
  const cal = CalendarApp.getCalendarById(c.calendar);
  if (!cal) throw new Error('The configured Athan calendar was not found or is inaccessible.');
  // Read a full day behind so duplicate/conflicting prayer events for today are included.
  const events = cal.getEvents(new Date(nowMs - 24*60*60*1000),new Date(nowMs + ATHAN.lookAheadMs));
  const result = collectEvents_(events);
  return {calendar:c.calendar,fetchedMs:nowMs,schedule:result.schedule,conflicts:result.conflicts};
}

function refreshSchedule_(p,c,nowMs) {
  const schedule = fetchSchedule_(c,nowMs);
  const serialized = JSON.stringify(schedule);
  if (serialized.length > 8000) throw new Error('Too many matching events; use a dedicated Athan calendar.');
  p.setProperty(ATHAN.props.cache,serialized);
  for (const x of schedule.conflicts) console.warn('Conflicting calendar prayer times; skipped: '+x.key);
  return schedule;
}

function pruneLedger_(ledger,nowMs) {
  const clean = {};
  for (const [k,v] of Object.entries(ledger)) {
    if (v && Number.isFinite(v.atMs) && v.atMs >= nowMs - ATHAN.ledgerRetentionMs) clean[k]=v;
  }
  return clean;
}
function dueEvents_(cache,ledger,nowMs,activeSince) {
  return cache.schedule.filter(e=>e.startMs>=activeSince &&
    e.startMs<=nowMs && nowMs-e.startMs<=ATHAN.maxLateMs &&
    !Object.prototype.hasOwnProperty.call(ledger,e.key));
}
function deviceFor_(event,c) { return event.prayer==='Fajr' ? c.fajr : c.regular; }

function voiceMonkeyRequest_(route,c,device) {
  // Token sent to fixed HTTPS host via Authorization header, not URL or logs.
  const options = {method:device ? 'post' : 'get',
    headers:{Authorization:'Bearer '+c.token},
    muteHttpExceptions:true,followRedirects:false};
  if (device) {
    options.contentType='application/json';
    options.payload=JSON.stringify({device});
  }
  let response;
  try { response=UrlFetchApp.fetch(ATHAN.endpoint+route, options); }
  catch (_) { throw new Error('Voice Monkey transport failure (delivery uncertain; no automatic retry).'); }
  const status=response.getResponseCode();
  let body;
  try { body=JSON.parse(response.getContentText()); } catch (_) { body=null; }
  if (status!==200 || !body || body.success!==true) {
    const known=['MISSING_DEVICE','TOO_MANY_DEVICES','DEVICE_NOT_FOUND','UNAUTHORIZED','INVALID_TOKEN','THROTTLED','MONTHLY_QUOTA_EXCEEDED','ALEXA_TRIGGER_FAILED'];
    const reason=body && known.includes(body.error) ? ' '+body.error : '';
    throw new Error('Voice Monkey HTTP '+status+reason+'; no automatic retry.');
  }
  if (device && body.data!=='OK') throw new Error('Voice Monkey did not confirm OK; no automatic retry.');
  return body.data;
}

/** Read-only: list eligible routine-device IDs; never fires a routine or logs the token. */
function listVoiceMonkeyRoutineDevices() {
  const p=PropertiesService.getScriptProperties();
  const token=String(p.getProperty(ATHAN.props.token)||'').trim();
  if (!token) throw new Error('Add VM_API_TOKEN in Script Properties first.');
  const list=voiceMonkeyRequest_('/devices',{token});
  if (!Array.isArray(list)) throw new Error('Unexpected Voice Monkey devices response.');
  const devices=list.filter(d=>d.capability==='routines').map(d=>({id:d.id,name:d.name}));
  console.log(JSON.stringify(devices,null,2));
  return devices;
}

function verifyDevices_(c) {
  const list=voiceMonkeyRequest_('/devices',c);
  if (!Array.isArray(list) || ![c.fajr,c.regular].every(id=>list.some(d=>d.id===id && d.capability==='routines')))
    throw new Error('One or both configured device IDs are not Voice Monkey Routine Triggers.');
}

/** Read-only: preview upcoming prayer dates and selected routing, without sending to Alexa. */
function preview() {
  const p=PropertiesService.getScriptProperties(),c=readConfig_(p), now=Date.now();
  const data=fetchSchedule_(c,now);
  const list=data.schedule.filter(e=>e.startMs>=now).map(e=>({prayer:e.prayer,berlin:displayTime_(e.startMs),routine:e.prayer==='Fajr'?'Fajr':'Regular'}));
  console.log(JSON.stringify({upcoming:list,conflicts:data.conflicts},null,2));
  if (!list.length) console.warn('No upcoming recognized prayer events. Check the calendar ID and exact event titles.');
  return list;
}

/** Read-only: show quota without consuming a Voice Monkey Alexa request. */
function voiceMonkeyUsage() {
  const p=PropertiesService.getScriptProperties(),token=String(p.getProperty(ATHAN.props.token)||'').trim();
  if (!token) throw new Error('Add VM_API_TOKEN first.');
  const d=voiceMonkeyRequest_('/usage',{token});
  const result={plan:d.plan,used:d.used,limit:d.limit,remaining:d.remaining,periodEnd:d.periodEnd};
  console.log(JSON.stringify(result,null,2)); return result;
}

function withLock_(callback) {
  const lock=LockService.getScriptLock();
  if (!lock.tryLock(1000)) return null;
  try { return callback(); } finally { lock.releaseLock(); }
}

/** Install exactly one timer, still PAUSED; does not trigger an Alexa routine. */
function install() {
  const result=withLock_(()=>{
    const p=PropertiesService.getScriptProperties(),c=readConfig_(p);
    p.setProperty(ATHAN.props.enabled,'false');
    verifyDevices_(c);
    const schedule=refreshSchedule_(p,c,Date.now());
    if (!schedule.schedule.some(e=>e.startMs>Date.now())) throw new Error('No upcoming recognized prayer events in the next 36 hours.');
    for (const t of ScriptApp.getProjectTriggers()) {
      if (t.getHandlerFunction()===ATHAN.handler) ScriptApp.deleteTrigger(t);
    }
    ScriptApp.newTrigger(ATHAN.handler).timeBased().everyMinutes(ATHAN.pollMinutes).create();
    return 'Installed, PAUSED. Disable the old IFTTT applet before running activate().';
  });
  if (result===null) throw new Error('Scheduler is busy; try install again.');
  console.log(result);
}

/** Enable future events ONLY after disabling the old IFTTT applet. No immediate send. */
function activate() {
  const result=withLock_(()=>{
    const p=PropertiesService.getScriptProperties(),c=readConfig_(p);
    if (!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()===ATHAN.handler))
      throw new Error('Run install() first.');
    verifyDevices_(c);
    const data=refreshSchedule_(p,c,Date.now());
    if (!data.schedule.some(e=>e.startMs>Date.now())) throw new Error('No upcoming prayer events; activation stopped.');
    // Preserve the ledger across reinstalls; do not replay already-started events.
    p.setProperties({[ATHAN.props.since]:String(Date.now()),[ATHAN.props.enabled]:'true'});
    return 'Active. Only future Fajr, Dhuhr, Asr, Maghrib, Isha events can fire.';
  });
  if (result===null) throw new Error('Scheduler is busy; try activate again.');
  console.log(result);
}

/** Stop only this script's minute timer. Does not delete events, routines or tokens. */
function stop() {
  const result=withLock_(()=>{
    const p=PropertiesService.getScriptProperties();
    p.setProperty(ATHAN.props.enabled,'false');
    for (const t of ScriptApp.getProjectTriggers()) if (t.getHandlerFunction()===ATHAN.handler) ScriptApp.deleteTrigger(t);
    return 'Stopped.';
  });
  if (result===null) throw new Error('Scheduler is busy; try stop again.');
  console.log(result);
}

/** Main handler: never run before the event; skip stale events instead of announcing late. */
function athanTick() {
  const p=PropertiesService.getScriptProperties();
  if (p.getProperty(ATHAN.props.enabled)!=='true') return;
  return withLock_(()=>{
    if (p.getProperty(ATHAN.props.enabled)!=='true') return;
    const c=readConfig_(p);
    const sinceRaw=p.getProperty(ATHAN.props.since);
    const since=Number(sinceRaw);
    if (!sinceRaw || !Number.isFinite(since) || since<=0) throw new Error('Activation timestamp missing; run activate().');
    let now=Date.now();
    const ledger=pruneLedger_(jsonProperty_(p,ATHAN.props.ledger,{}),now);
    let cache=jsonProperty_(p,ATHAN.props.cache,null);
    if (!cache || cache.calendar!==c.calendar || !Number.isFinite(cache.fetchedMs) || now-cache.fetchedMs>=ATHAN.refreshMs)
      cache=refreshSchedule_(p,c,now);
    let due=dueEvents_(cache,ledger,Date.now(),since);
    if (!due.length) return;
    // Before sending, check live calendar so recent changes/cancellations cannot fire a stale event.
    cache=refreshSchedule_(p,c,Date.now());
    due=dueEvents_(cache,ledger,Date.now(),since);
    const errors=[];
    for (const e of due) {
      now=Date.now();
      if (now-e.startMs>ATHAN.maxLateMs) continue;
      // Persist BEFORE making the side-effect. Ambiguous failures never replay a prayer.
      ledger[e.key]={atMs:now,state:'attempted'};
      p.setProperty(ATHAN.props.ledger,JSON.stringify(ledger));
      try {
        voiceMonkeyRequest_('/trigger',c,deviceFor_(e,c));
        ledger[e.key].state='accepted';
        console.log('Accepted '+e.key+' at '+displayTime_(now)+'; late by '+Math.round((now-e.startMs)/1000)+'s.');
      } catch (error) {
        ledger[e.key].state='failed-or-uncertain';
        errors.push(e.key+': '+String(error.message));
      }
      p.setProperty(ATHAN.props.ledger,JSON.stringify(ledger));
    }
    if (errors.length) throw new Error(errors.join('; ')); // Apps Script failure notification / execution log
  });
}
