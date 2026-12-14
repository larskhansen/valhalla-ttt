import { describe, expect, test } from "@jest/globals";
import type { Ride } from "./rotation";
import { isRide, readJson } from "./team-validation";

const rider = { id: "rider-1", name: "Rider", seconds: 45, active: true };
const ride: Ride = {
  riders: [rider],
  deadline: null,
  remaining: 15_000,
  total: 45_000,
  eventAt: Date.UTC(2026, 11, 17, 18),
};

describe("saved rotation validation", () => {
  test("accepts a paused ride and an empty new team", () => {
    expect(isRide(ride)).toBe(true);
    expect(isRide({ ...ride, riders: [], remaining: 0, total: 0 })).toBe(true);
  });

  test.each([
    ["duplicate rider IDs", { riders: [rider, { ...rider, name: "Other" }] }],
    ["an out-of-range pull time", { riders: [{ ...rider, seconds: 600 }] }],
    ["a fractional pull time", { riders: [{ ...rider, seconds: 1.5 }] }],
    ["a blank rider name", { riders: [{ ...rider, name: "  " }] }],
    ["remaining time greater than the total", { remaining: ride.total + 1 }],
    [
      "a running timer without an active rider",
      {
        deadline: 100_000,
        riders: [{ ...rider, active: false }],
      },
    ],
    [
      "an event outside the database date range",
      { eventAt: Date.UTC(10_000, 0, 1) },
    ],
  ])("rejects %s", (_description, fields) => {
    expect(isRide({ ...ride, ...fields })).toBe(false);
  });
});

describe("JSON request decoding", () => {
  test("accepts a JSON content type with a charset", async () => {
    const request = new Request("http://localhost/api/teams", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: '{"name":"Team"}',
    });

    await expect(readJson(request)).resolves.toEqual({ name: "Team" });
  });

  test.each([
    ["malformed JSON", "application/json", "{"],
    ["a non-JSON content type", "text/plain", '{"name":"Team"}'],
  ])("rejects %s", async (_description, contentType, body) => {
    const request = new Request("http://localhost/api/teams", {
      method: "POST",
      headers: { "content-type": contentType },
      body,
    });

    await expect(readJson(request)).resolves.toBeNull();
  });
});

test("accepts a 24-hour Thursday time and rejects invalid values", () => {
  expect(isRide({ ...ride, thursdayTime: "00:00" })).toBe(true);
  expect(isRide({ ...ride, thursdayTime: "24:00" })).toBe(false);
  expect(isRide({ ...ride, thursdayTime: "19:60" })).toBe(false);
});
