import Renderer, {act} from 'react-test-renderer';
import {AppState, Linking, Modal, Platform, Text, TouchableOpacity} from 'react-native';
import type {AppStateStatus} from 'react-native';
import {AppHealthModal} from '../src/components/AppHealthModal';
import {getDeviceHealth} from '../src/TrackingSdk';
import type {DeviceHealth} from '../src/TrackingSdk';
import {isTrackingReady} from '../src/trackingReadiness';
import {mapIOSAppHealth} from '../src/iosAppHealth';

jest.mock('../src/TrackingSdk', () => ({getDeviceHealth: jest.fn()}));

const ready: DeviceHealth = {
  locationPermissionOff: false, preciseLocationOff: false,
  backgroundLocationPermissionOff: false, motionActivityDisabled: false,
  locationServiceOff: false, batteryOptimizationEnabled: false,
  autoStartManagementAvailable: false, autoStartStatus: 'NOT_APPLICABLE',
};
let tree: Renderer.ReactTestRenderer;
let onResume: (state: AppStateStatus) => void | Promise<void>;
const dismiss = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    onResume = listener;
    return {remove: jest.fn()};
  });
  jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
});
afterEach(() => {
  if (tree) act(() => tree.unmount());
  jest.restoreAllMocks();
});

async function render(health: DeviceHealth) {
  await act(async () => {
    tree = Renderer.create(<AppHealthModal health={health} onDismiss={dismiss} />);
  });
}

test('hardware Back cannot dismiss missing required permissions', async () => {
  await render({...ready, backgroundLocationPermissionOff: true});
  act(() => tree.root.findByType(Modal).props.onRequestClose());
  expect(dismiss).not.toHaveBeenCalled();
});

test('opening Settings does not dismiss the permission gate', async () => {
  await render({...ready, locationPermissionOff: true});
  const fix = tree.root.findAllByType(TouchableOpacity)
    .find(button => button.props.accessibilityLabel === 'Fix location access')!;
  await act(async () => fix.props.onPress());
  expect(Linking.openSettings).toHaveBeenCalled();
  expect(dismiss).not.toHaveBeenCalled();
});

test('returning from Settings without granting permission still blocks Back', async () => {
  const denied = {...ready, motionActivityDisabled: true};
  jest.mocked(getDeviceHealth).mockResolvedValue(denied);
  await render(denied);
  await act(async () => onResume('active'));
  act(() => tree.root.findByType(Modal).props.onRequestClose());
  expect(getDeviceHealth).toHaveBeenCalled();
  expect(dismiss).not.toHaveBeenCalled();
});

test('returning with all required settings enabled allows dismissal', async () => {
  jest.mocked(getDeviceHealth).mockResolvedValue(ready);
  await render({...ready, preciseLocationOff: true});
  await act(async () => onResume('active'));
  act(() => tree.root.findByType(Modal).props.onRequestClose());
  expect(dismiss).toHaveBeenCalledTimes(1);
});

test('failed health recheck cannot authorize dismissal using stale healthy state', async () => {
  jest.mocked(getDeviceHealth).mockResolvedValue(null);
  await render(ready);
  await act(async () => onResume('active'));
  act(() => tree.root.findByType(Modal).props.onRequestClose());
  expect(dismiss).not.toHaveBeenCalled();
});

test.each(['locationPermissionOff', 'preciseLocationOff', 'backgroundLocationPermissionOff',
  'motionActivityDisabled', 'locationServiceOff'] as const)('%s blocks final readiness', issue => {
  expect(isTrackingReady({...ready, [issue]: true})).toBe(false);
});

test('unknown health blocks tracking; healthy device passes', () => {
  expect(isTrackingReady(null)).toBe(false);
  expect(isTrackingReady(ready)).toBe(true);
});

test('iOS shows exactly its three checks in the existing modal', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  await render(mapIOSAppHealth({locationPermission: 'always', motionActivityPermission: 'authorized', notificationPermission: 'authorized'})!);
  const texts = tree.root.findAllByType(Text).map(node => node.props.children);
  expect(texts).toContain('Location access');
  expect(texts).toContain('Motion activity');
  expect(texts).toContain('Notifications');
  expect(texts).not.toContain('Precise location');
  expect(texts).not.toContain('Background location');
  expect(texts).not.toContain('Device Location');
  act(() => tree.root.findByType(Modal).props.onRequestClose());
  expect(dismiss).toHaveBeenCalledTimes(1);
});

test('iOS notification denial blocks dismissal and opens app Settings', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  await render(mapIOSAppHealth({locationPermission: 'always', motionActivityPermission: 'authorized', notificationPermission: 'denied'})!);
  act(() => tree.root.findByType(Modal).props.onRequestClose());
  expect(dismiss).not.toHaveBeenCalled();
  const fix = tree.root.findAllByType(TouchableOpacity)
    .find(button => button.props.accessibilityLabel === 'Fix notifications')!;
  await act(async () => fix.props.onPress());
  expect(Linking.openSettings).toHaveBeenCalled();
  expect(dismiss).not.toHaveBeenCalled();
});
