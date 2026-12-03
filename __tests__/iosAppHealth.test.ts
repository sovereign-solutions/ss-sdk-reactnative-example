import {mapIOSAppHealth} from '../src/iosAppHealth';
import {isTrackingReady} from '../src/trackingReadiness';

const ready = {locationPermission: 'always', motionActivityPermission: 'authorized', notificationPermission: 'authorized'};

test('maps the three native iOS health fields without Android-only requirements', () => {
  const health = mapIOSAppHealth(ready)!;
  expect(health.iosAppHealth).toEqual(ready);
  expect(health.preciseLocationOff).toBe(false);
  expect(health.locationServiceOff).toBe(false);
  expect(isTrackingReady(health)).toBe(true);
});

test.each(['denied', 'restricted', 'not_determined', 'unknown', ''])('%s cannot authorize any iOS permission', status => {
  for (const key of Object.keys(ready)) {
    expect(isTrackingReady(mapIOSAppHealth({...ready, [key]: status}))).toBe(false);
  }
});

test.each(['when_in_use', 'WhenInUse', 'authorizedWhenInUse'])('%s is insufficient for background duty', locationPermission => {
  expect(isTrackingReady(mapIOSAppHealth({...ready, locationPermission}))).toBe(false);
});

test.each(['provisional', 'ephemeral'])('%s notification authorization is supported', notificationPermission => {
  expect(isTrackingReady(mapIOSAppHealth({...ready, notificationPermission}))).toBe(true);
});

test.each([null, undefined, false, 'authorized', []])('invalid SDK response %p fails closed', response => {
  expect(mapIOSAppHealth(response)).toBeNull();
});

test('missing or incorrectly typed fields are not granted', () => {
  expect(isTrackingReady(mapIOSAppHealth({}))).toBe(false);
  expect(isTrackingReady(mapIOSAppHealth({...ready, notificationPermission: true}))).toBe(false);
});
