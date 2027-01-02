import test from 'node:test';
import assert from 'node:assert/strict';
import {Prayer, CalculationMode, getDay, getPrayer, getPrayers, getRange,
  getSupportedPrayers, getSupportedData, calculateBerlinDay, calculateBerlinYear} from 'berlin-unified-prayer-times';

const date = '2027-01-15';
test('typed lookups through the public package', () => {
  const day = getDay(date);
  assert.ok(Object.isFrozen(Prayer) && Object.isFrozen(CalculationMode));
  assert.deepEqual(day.map(e => e.prayer), getSupportedPrayers());
  assert.deepEqual(day.map(e => e.time), ['06:07','08:04','12:21','14:06','16:28','18:11']);
  assert.equal(getPrayer(date, Prayer.Fajr).instant, '2027-01-15T05:07:00.000Z');
  assert.deepEqual(getPrayers(date, [Prayer.Isha, Prayer.Fajr]), [day[5], day[0]]);
  assert.equal(day[0].profile, getSupportedData().verifiedProfiles[2027]);
  assert.equal(getDay(date, CalculationMode.Calculated)[0].time, calculateBerlinDay(date).times.fajr);
});
test('inclusive ranges and annual parity', () => {
  const annual = calculateBerlinYear(2027, {mode:'reconstructed-2027'});
  const days = getRange('2027-01-01','2027-12-31');
  assert.equal(days.length,365);
  days.forEach((day,i) => day.forEach(e => {
    assert.equal(e.instant, annual.days[i].instants[e.prayer]);
    assert.equal(e.status, annual.days[i].status[e.prayer]);
  }));
  assert.deepEqual(getRange('2027-03-27','2027-03-28').map(d => d[2].time.slice(0,2)), ['12','13']);
  assert.equal(getRange('2028-02-28','2028-03-01').length,3);
  assert.deepEqual(getRange('2027-12-31','2028-01-01').map(d => d[0].mode), ['corrected','calculated']);
});
test('strict validation', () => {
  for (const selector of [[],['isha','isha'],['unknown'],null,Array(1)]) assert.throws(() => getPrayers(date,selector));
  for (const bad of ['2027-02-29','2027-1-01','2101-01-01',null]) assert.throws(() => getDay(bad));
  assert.throws(() => getDay(date,'official'));
  assert.throws(() => getRange(date,'2027-01-01'));
  assert.throws(() => getRange(date,'2028-01-01',CalculationMode.Corrected));
});
