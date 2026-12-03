import {signOutSession} from '../src/signOutSession';
import {getTrackingStateOrThrow, saveSignedInUsername, stopTracking} from '../src/TrackingSdk';

jest.mock('../src/TrackingSdk', () => ({
  getTrackingStateOrThrow: jest.fn(),
  saveSignedInUsername: jest.fn(), stopTracking: jest.fn(),
}));
beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(getTrackingStateOrThrow).mockResolvedValue(false);
  jest.mocked(stopTracking).mockResolvedValue('Tracking stopped');
  jest.mocked(saveSignedInUsername).mockResolvedValue(undefined);
});

test('stops and verifies tracking before clearing sign-in', async () => {
  await signOutSession();
  expect(stopTracking).toHaveBeenCalledTimes(1);
  expect(getTrackingStateOrThrow).toHaveBeenCalledTimes(1);
  expect(saveSignedInUsername).toHaveBeenCalledWith('');
  expect(jest.mocked(stopTracking).mock.invocationCallOrder[0])
    .toBeLessThan(jest.mocked(saveSignedInUsername).mock.invocationCallOrder[0]!);
});

test('stop failure preserves sign-in', async () => {
  jest.mocked(stopTracking).mockRejectedValue(new Error('sync forbidden'));
  await expect(signOutSession()).rejects.toThrow('sync forbidden');
  expect(saveSignedInUsername).not.toHaveBeenCalled();
});

test('a successful callback with tracking still active cannot sign out', async () => {
  jest.mocked(getTrackingStateOrThrow).mockReset().mockResolvedValue(true);
  await expect(signOutSession()).rejects.toThrow('Tracking is still running');
  expect(saveSignedInUsername).not.toHaveBeenCalled();
});

test('state query failure cannot be mistaken for stopped tracking', async () => {
  jest.mocked(getTrackingStateOrThrow).mockReset().mockRejectedValue(new Error('state unavailable'));
  await expect(signOutSession()).rejects.toThrow('state unavailable');
  expect(saveSignedInUsername).not.toHaveBeenCalled();
});

test('off-duty sign-out still shuts down leftover background work', async () => {
  jest.mocked(getTrackingStateOrThrow).mockReset().mockResolvedValue(false);
  await signOutSession();
  expect(stopTracking).toHaveBeenCalledTimes(1);
  expect(saveSignedInUsername).toHaveBeenCalledWith('');
});

test('session storage failure is reported after stopping tracking', async () => {
  jest.mocked(saveSignedInUsername).mockRejectedValue(new Error('storage unavailable'));
  await expect(signOutSession()).rejects.toThrow('storage unavailable');
  expect(stopTracking).toHaveBeenCalledTimes(1);
});
