# Athan Calendar → Voice Monkey → Alexa

A private, standalone Google Apps Script replacement for the IFTTT applet. The script does **not** create or alter any calendar events, Alexa routines, or audio. It calls a configured Voice Monkey v3 routine-trigger device when a recognized prayer event starts. The Google calendar remains the source of truth.

This optional calendar bridge is versioned with the repository. It runs independently of the calculation libraries and requires no Cloudflare service. The Alexa setup below can also be reused by a future Cloudflare runner. Keep only one scheduler active.

## Connect Voice Monkey v3 to Alexa

1. Check the [free plan](https://voicemonkey.io/pricing). It currently includes three routine triggers and 200 requests per month. Two triggers and up to 155 scheduled calls in a 31-day month fit if other account activity leaves enough quota.
2. On the Amazon marketplace used by your Echo, [enable Voice Monkey](https://voicemonkey.io/docs/getting-started/enable-skill) in Alexa → More → Skills & Games. Follow account linking and permission prompts. Sign into the [console](https://app.voicemonkey.io/) with the same Amazon account.
3. Go to [Routine Triggers](https://app.voicemonkey.io/routines) → Add New Trigger. Create `Athan Fajr`, then repeat for `Athan Regular`. Choose Routine Trigger for both. Alexa handles playback.
4. Open the Alexa mobile app → More → Routines → +. Name the first routine. Under **When** choose **Add an event** (sometimes **When this happens**). Follow the path below. Voice Monkey v3 automatically registers one shared Alexa device and adds named events beneath it. No manual discovery is needed.
5. Under **Alexa will** → **Add an action**, select your existing Fajr skill or supported playback action. Choose the intended Echo where offered and save. Repeat with the regular event and regular action. If you already have working routines, preserve their playback settings when changing the trigger. Labels vary by region and app version.

```text
Smart Home → Alexa Voice Monkey v3 → VM Routines
    ├─ Athan Fajr    → Fajr routine    → existing Fajr playback
    └─ Athan Regular → Regular routine → existing regular playback
```

See [Voice Monkey device setup](https://voicemonkey.io/docs/getting-started/add-device) and [Amazon’s routine guide](https://www.amazon.com/gp/help/customer/display.html?nodeId=G2PYLKJN3XVZ55EQ).

6. Only with the owner’s approval, isolate one routine and one Echo at a suitable time. With scheduled senders paused, trigger that event once in the console. Check routine history and playback before testing the other separately. This is a live request. Skip this step for a read-only setup.

## Configure the Google scheduler

1. Open [Voice Monkey API tokens](https://app.voicemonkey.io/tokens), create a dedicated token, and copy it privately. Use v3 Routine Trigger device IDs, not display names. An existing legacy v2 token/device may not work with v3; check the [migration guide](https://voicemonkey.io/docs/migrating-from-v2) without changing your plan automatically.
2. At [Google Apps Script](https://script.google.com/), create a **private standalone project** called `Berlin Athan Scheduler`. Paste `AthanScheduler.gs` into `Code.gs`. In Project Settings, set timezone to Europe/Berlin and enable "Show appsscript.json manifest file in editor", then replace the manifest with the provided `appsscript.json` (read-only Calendar access, script triggers, outbound HTTPS only).
3. Google Calendar settings → your dedicated Athan calendar → **Integrate calendar → Calendar ID**. Use the calendar containing the verified daily events that you actually want played, not your personal/default calendar or a calendar with duplicate old import data.
4. Apps Script → Project Settings → **Script Properties** → add:

| Property | Value |
|---|---|
| `ATHAN_CALENDAR_ID` | Calendar ID you copied |
| `VM_API_TOKEN` | Private Voice Monkey v3 token |
| `VM_FAJR_TRIGGER_ID` | Fajr Routine Trigger device ID |
| `VM_REGULAR_TRIGGER_ID` | Regular Athan Routine Trigger device ID |

You can initially configure only the token and run `listVoiceMonkeyRoutineDevices()` to list the eligible IDs. Do not paste the token into chat, source code, a public repository or a URL. Script properties are readable by project editors; keep the project private.

5. Run `preview()` and approve Google's requested permissions yourself. Confirm expected dates and Fajr/Regular routing in the execution log. Run `voiceMonkeyUsage()` to see current plan and remaining calls, without using an Alexa request.
6. Run `install()`. It validates the calendar and routine-device IDs; it creates exactly one every-minute timer, **paused** by default. It does not fire any routine.
7. Disable the old **IFTTT applet** first, so two automations cannot trigger the same Athan. Then run `activate()`. It will only trigger future event starts; it does not play anything immediately upon activation.

## Troubleshooting and rollback

- Missing events? Check the linked Amazon account and marketplace, reopen the Alexa app and look under **VM Routines** on the shared v3 device. Verify exact names and check both IDs with `listVoiceMonkeyRoutineDevices()`.
- Empty preview? Verify calendar access, exact event titles and future timed events within 36 hours. Installation writes a paused timer and cache. Calendar access remains read-only.
- To roll back, run `stop()`, confirm the timer is gone and check history for the latest attempt before restoring any former routine triggers and enabling a previous scheduler. Revoke the dedicated token if retiring this project.

## Behaviour and timing

- Exact normalized event titles accepted: Fajr, Zuhr/Dhuhr, Asr, Maghrib, Isha (and the corresponding Arabic names). Sunrise, all-day events, reminders and unrelated events ignored. If using different event titles, update the explicit allowlist rather than matching all events.
- Google event start timestamps are absolute instants. Europe/Berlin is used for dates, logs, and per-prayer deduplication including DST. The script does not calculate prayer times.
- One dispatch attempt per logical Berlin date/prayer. Duplicate imports with identical start timestamps collapse; differing times for the same prayer/date are flagged and skipped until fixed. A lock and persistent ledger prevent overlapping executions and repeat playback. The attempted record is saved before the HTTP call. An uncertain network failure is not automatically repeated because the remote service might have played the adhan already.
- The one-minute timer is approximate and can be delayed by Google or network conditions. Sends occur only after the scheduled start, with a 3-minute maximum delay. Older events are skipped rather than replayed. A cached schedule is refreshed every 5 minutes, and live calendar is re-read immediately before any due dispatch. Very last-minute calendar additions may not be detected; import the schedule in advance.
- At most five calls per normal day (31-day month: 155 of 200 requests on the current Voice Monkey free plan). Other Voice Monkey use consumes the same account quota. Google consumer Apps Script has total trigger runtime of 90 minutes/day; lightweight minute checks are designed to stay below that, but actual runtime must be monitored via Executions after deployment. No guarantee of exact-to-the-second delivery.
- To disable, run `stop()`; it removes only this timer and pauses the script. Existing calendar events, Alexa routines, Voice Monkey account, stored token and recent ledger remain unchanged.
- For any error, check Apps Script Executions, Voice Monkey Usage and Alexa routine history. Correct configuration or calendar conflicts. Do not manually repeat an ambiguous delivery. Re-run install/activate if you stopped the script. Native 5/15-minute calendar reminders continue as usual; they do not consume Voice Monkey calls.

## Validation

`node --test scheduler.test.cjs` — 11 offline tests with simulated Google Apps Script and Voice Monkey APIs. Tests exclude Sunrise, route Fajr/regular correctly, cover duplicate/overlap protections, read-only calls, DST, no early playback, no stale playback or automatic retry.

## Package for a future release

From the repository root at the intended commit, run this command to make a local ZIP containing only tracked helper files. Use the same commit as the library release. Attach the ZIP manually when preparing that release.

```sh
git archive --format=zip --output="athan-scheduler-$(git rev-parse --short HEAD).zip" HEAD:scripts/google-apps-script
```

## Official documentation

- [Voice Monkey trigger](https://voicemonkey.io/docs/api/trigger) and [authentication](https://voicemonkey.io/docs/api/authentication)
- [Voice Monkey pricing](https://voicemonkey.io/pricing), [usage](https://voicemonkey.io/docs/api/usage)
- [Installable Apps Script triggers](https://developers.google.com/apps-script/guides/triggers/installable), [Google quotas](https://developers.google.com/apps-script/guides/services/quotas)
