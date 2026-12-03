import type {DeviceHealth} from './TrackingSdk';

/** Missing health information must never authorize tracking. */
export function isTrackingReady(health: DeviceHealth | null): boolean {
  return Boolean(health && !health.locationPermissionOff && !health.preciseLocationOff &&
    !health.backgroundLocationPermissionOff && !health.motionActivityDisabled &&
    !health.locationServiceOff && !health.notificationPermissionOff);
}
