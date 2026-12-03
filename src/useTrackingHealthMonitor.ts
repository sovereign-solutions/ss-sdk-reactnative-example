import {useEffect, useState} from 'react';
import {AppState, Platform} from 'react-native';
import {getDeviceHealth, getSavedTrackingStatus} from './TrackingSdk';
import type {DeviceHealth} from './TrackingSdk';
import {isTrackingReady} from './trackingReadiness';

/** Recheck active duty on resume and while foregrounded (e.g. GPS quick settings). */
export function useTrackingHealthMonitor(enabled: boolean) {
  const [health, setHealth] = useState<DeviceHealth | null>(null);
  useEffect(() => {
    if (!enabled || (Platform.OS !== 'android' && Platform.OS !== 'ios')) return;
    let mounted = true;
    let checking = false;
    const check = async () => {
      if (checking || (AppState.currentState && AppState.currentState !== 'active')) return;
      checking = true;
      try {
        const duty = await getSavedTrackingStatus();
        if (!mounted) return;
        if (!duty.enabled) {
          setHealth(null);
          return;
        }
        const updated = await getDeviceHealth();
        if (mounted && updated) setHealth(isTrackingReady(updated) ? null : updated);
      } catch (error) {
        console.warn('Unable to recheck tracking permissions:', error);
      } finally {
        checking = false;
      }
    };
    void check();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void check();
    });
    const timer = setInterval(() => { void check(); }, 5000);
    return () => { mounted = false; subscription.remove(); clearInterval(timer); };
  }, [enabled]);
  return {health, dismiss: () => setHealth(null)};
}
