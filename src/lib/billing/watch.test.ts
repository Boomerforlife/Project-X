import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { nextCheckMs, watchForPayment } from "./watch";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("notices a payment the window never reported, after letting Razorpay's own screen finish", async () => {
  let paid = false;
  const onPaid = vi.fn();
  watchForPayment(async () => paid, onPaid, 8_000);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(onPaid).not.toHaveBeenCalled();
  paid = true;
  await vi.advanceTimersByTimeAsync(5_000);
  expect(onPaid).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(8_000);
  expect(onPaid).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(onPaid).toHaveBeenCalledTimes(1);
});

it("does nothing once stopped, even in the grace time", async () => {
  const onPaid = vi.fn();
  const stop = watchForPayment(async () => true, onPaid, 8_000);
  await vi.advanceTimersByTimeAsync(6_000);
  stop();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(onPaid).not.toHaveBeenCalled();
});

it("survives errors, and gives up after 15 minutes having asked only a few dozen times", async () => {
  const ask = vi.fn(async () => {
    throw new Error("offline");
  });
  watchForPayment(ask, vi.fn(), 0);
  await vi.advanceTimersByTimeAsync(60 * 60_000);
  expect(ask.mock.calls.length).toBeGreaterThan(50);
  expect(ask.mock.calls.length).toBeLessThan(80);
  expect(nextCheckMs(15 * 60_000)).toBeNull();
});
