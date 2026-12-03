import Renderer, {act} from 'react-test-renderer';
import {AppState, Platform} from 'react-native';
import type {AppStateStatus} from 'react-native';
import {getDeviceHealth, getSavedTrackingStatus} from '../src/TrackingSdk';
import type {DeviceHealth} from '../src/TrackingSdk';
import {useTrackingHealthMonitor} from '../src/useTrackingHealthMonitor';

jest.mock('../src/TrackingSdk', () => ({getDeviceHealth: jest.fn(), getSavedTrackingStatus: jest.fn()}));
const ready: DeviceHealth = {
  locationPermissionOff: false, preciseLocationOff: false, backgroundLocationPermissionOff: false,
  locationServiceOff: false, motionActivityDisabled: false, batteryOptimizationEnabled: false,
  autoStartManagementAvailable: false, autoStartStatus: 'NOT_APPLICABLE',
};
let result: ReturnType<typeof useTrackingHealthMonitor>;
let resume: (state: AppStateStatus) => void;
let tree: Renderer.ReactTestRenderer;
const originalState = AppState.currentState;
function Harness() { result = useTrackingHealthMonitor(true); return null; }

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  jest.spyOn(globalThis, 'clearInterval');
  jest.replaceProperty(Platform, 'OS', 'android');
  Object.defineProperty(AppState, 'currentState', {value: 'active', configurable: true, writable: true});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_name, listener) => {
    resume = listener;
    return {remove: jest.fn()};
  });
  jest.mocked(getSavedTrackingStatus).mockResolvedValue({enabled: true, username: 'test'});
  jest.mocked(getDeviceHealth).mockResolvedValue(ready);
});
afterEach(() => {
  if (tree) act(() => tree.unmount());
  expect(clearInterval).toHaveBeenCalled();
  jest.clearAllTimers();
  jest.restoreAllMocks();
  jest.clearAllMocks();
  jest.useRealTimers();
  Object.defineProperty(AppState, 'currentState', {value: originalState, configurable: true, writable: true});
});
async function mount() {
  await act(async () => { tree = Renderer.create(<Harness />); });
}

test.each(['android', 'ios'] as const)('%s disabled permission during duty is reported on resume', async platform => {
  jest.replaceProperty(Platform, 'OS', platform);
  await mount();
  expect(result.health).toBeNull();
  const denied = {...ready, backgroundLocationPermissionOff: true};
  jest.mocked(getDeviceHealth).mockResolvedValue(denied);
  await act(async () => resume('active'));
  expect(result.health).toEqual(denied);
  jest.mocked(getDeviceHealth).mockResolvedValue(ready);
  await act(async () => resume('active'));
  expect(result.health).toBeNull();
});

test('foreground GPS change is detected by periodic check', async () => {
  await mount();
  jest.mocked(getDeviceHealth).mockResolvedValue({...ready, locationServiceOff: true});
  await act(async () => jest.advanceTimersByTime(5000));
  expect(result.health?.locationServiceOff).toBe(true);
});

test('off-duty users do not get a permission popup', async () => {
  jest.mocked(getSavedTrackingStatus).mockResolvedValue({enabled: false, username: 'test'});
  await mount();
  await act(async () => resume('active'));
  expect(getDeviceHealth).not.toHaveBeenCalled();
  expect(result.health).toBeNull();
});
