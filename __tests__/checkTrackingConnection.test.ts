import {checkTrackingConnection} from '../src/checkTrackingConnection';

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  jest.useRealTimers();
});

test('accepts a reachable service without treating authentication status as offline', async () => {
  global.fetch = jest.fn().mockResolvedValue({status: 401});
  expect(await checkTrackingConnection('https://tracking.example/')).toBe(true);
});

test('blocks duty when the network request fails', async () => {
  global.fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));
  expect(await checkTrackingConnection('https://tracking.example/')).toBe(false);
});

test('blocks duty when a request times out', async () => {
  jest.useFakeTimers();
  global.fetch = jest.fn().mockImplementation((_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new Error('Aborted')));
  }));
  const result = checkTrackingConnection('https://tracking.example/');
  jest.advanceTimersByTime(8000);
  expect(await result).toBe(false);
  expect(jest.getTimerCount()).toBe(0);
});
