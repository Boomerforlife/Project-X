import { expect, it } from "vitest";
import { priceLine } from "./price";

const plan = (price_paise: number, launch_only = false) => ({ price_paise, launch_only });
const all = [plan(2900, true), plan(14900), plan(5900)];

it("shows a visitor the launch price, and a signed-in student the price anyone pays", () => {
  expect(priceLine(all, true)).toBe("From ₹29 for new accounts.");
  expect(priceLine(all, false)).toBe("From ₹59. No auto-renewal.");
});
it("says nothing it cannot back up", () => {
  expect(priceLine([plan(5900)], true)).toBe("From ₹59. No auto-renewal.");
  expect(priceLine([], true)).toBeNull();
  expect(priceLine([plan(2900, true)], false)).toBeNull();
});
