import {NativeModules, Platform} from 'react-native';
import {getDeviceHealth} from '../src/TrackingSdk';

jest.mock('react-native', () => ({
  Platform: {OS: 'ios'},
  NativeModules: {
    SsTrackingSdkModule: {getAppHealth: jest.fn()},
    TrackingSdk: {getDeviceHealth: jest.fn()},
  },
}));

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('iOS calls its getAppHealth bridge and maps all three permissions', async () => {
  const raw = {locationPermission: 'always', motionActivityPermission: 'authorized', notificationPermission: 'authorized'};
  NativeModules.SsTrackingSdkModule.getAppHealth.mockResolvedValue(raw);
  expect((await getDeviceHealth())?.iosAppHealth).toEqual(raw);
  expect(NativeModules.SsTrackingSdkModule.getAppHealth).toHaveBeenCalledTimes(1);
  expect(NativeModules.TrackingSdk.getDeviceHealth).not.toHaveBeenCalled();
});

test('unsupported iOS or native failure returns unavailable health', async () => {
  NativeModules.SsTrackingSdkModule.getAppHealth.mockRejectedValue(new Error('APP_HEALTH_UNSUPPORTED'));
  expect(await getDeviceHealth()).toBeNull();
});

test('malformed native response cannot appear healthy', async () => {
  NativeModules.SsTrackingSdkModule.getAppHealth.mockResolvedValue(null);
  expect(await getDeviceHealth()).toBeNull();
});

test('Android keeps using its original native health method', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const androidHealth = {locationPermissionOff: true};
  NativeModules.TrackingSdk.getDeviceHealth.mockResolvedValue(androidHealth);
  expect(await getDeviceHealth()).toEqual(androidHealth);
  expect(NativeModules.SsTrackingSdkModule.getAppHealth).not.toHaveBeenCalled();
});
