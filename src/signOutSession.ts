import {getTrackingStateOrThrow, saveSignedInUsername, stopTracking} from './TrackingSdk';

/** Keep sign-in intact if stopping tracking fails; never hide a running session. */
export async function signOutSession(): Promise<void> {
  // Always shut down: a stopped location engine can still have queued background work.
  await stopTracking();
  if (await getTrackingStateOrThrow()) {
    throw new Error('Tracking is still running. Please turn Duty Tracking OFF before signing out.');
  }
  await saveSignedInUsername('');
}
