import type {DeviceHealth} from './TrackingSdk';

export type IOSAppHealth = {
  locationPermission: string;
  motionActivityPermission: string;
  notificationPermission: string;
};

const normalize = (value: string) => value.toLowerCase().replace(/[\s_-]/g, '');

/** Unknown, missing and not-determined permissions must never count as granted. */
export function mapIOSAppHealth(response: unknown): DeviceHealth | null {
  if (!response || typeof response !== 'object' || Array.isArray(response)) return null;
  const raw = response as Record<string, unknown>;
  const read = (key: string) => typeof raw[key] === 'string' ? raw[key] as string : 'unknown';
  const iosAppHealth: IOSAppHealth = {
    locationPermission: read('locationPermission'),
    motionActivityPermission: read('motionActivityPermission'),
    notificationPermission: read('notificationPermission'),
  };
  const locationGranted = ['always', 'authorizedalways'].includes(normalize(iosAppHealth.locationPermission));
  const motionGranted = ['authorized', 'granted'].includes(normalize(iosAppHealth.motionActivityPermission));
  const notificationsGranted = ['authorized', 'granted', 'provisional', 'ephemeral']
    .includes(normalize(iosAppHealth.notificationPermission));
  return {
    iosAppHealth,
    locationPermissionOff: !locationGranted,
    backgroundLocationPermissionOff: !locationGranted,
    motionActivityDisabled: !motionGranted,
    notificationPermissionOff: !notificationsGranted,
    // These Android-specific checks are not reported by the iOS SDK.
    preciseLocationOff: false, locationServiceOff: false,
    batteryOptimizationEnabled: false, autoStartManagementAvailable: false,
    autoStartStatus: 'NOT_APPLICABLE',
  };
}
