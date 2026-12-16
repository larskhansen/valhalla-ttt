import { describe, expect, test } from "@jest/globals";
import {
  advanceRide,
  changeDuration,
  cutPull,
  eventInput,
  nextThursday,
  parseEventInput,
  remainingTime,
  scheduledEventAt,
  setLine,
  type Ride,
} from "./rotation";

const first = { id: "first", name: "First", seconds: 45, active: true };
const second = { id: "second", name: "Second", seconds: 30, active: true };
const skipped = { id: "skipped", name: "Skipped", seconds: 20, active: false };
const runningRide: Ride = {
  riders: [first, skipped, second],
  deadline: 100_000,
  remaining: 45_000,
  total: 45_000,
  eventAt: null,
};

describe("pull timer", () => {
  test("holds the current leader until the deadline and rotates exactly at zero", () => {
    expect(advanceRide(runningRide, 99_999)).toBe(runningRide);
    expect(advanceRide(runningRide, 100_000)).toEqual({
      ...runningRide,
      riders: [second, first, skipped],
      deadline: 130_000,
      remaining: 30_000,
      total: 30_000,
    });
  });

  test("catches up after multiple cycles without extending the current pull", () => {
    // Two full 75-second cycles, then the second rider's 30-second pull.
    const now = 280_001;
    const caughtUp = advanceRide(runningRide, now);

    expect(caughtUp.riders).toEqual([first, skipped, second]);
    expect(caughtUp.deadline).toBe(325_000);
    expect(remainingTime(caughtUp, now)).toBe(44_999);
  });

  test("keeps a sitting-out rider between the same riders across handoffs", () => {
    const third = { id: "third", name: "Third", seconds: 60, active: true };
    const ride = { ...runningRide, riders: [first, second, skipped, third] };
    const rotated = [second, skipped, third, first];

    expect(advanceRide(ride, 100_000).riders).toEqual(rotated);
    expect(cutPull(ride, 90_000).riders).toEqual(rotated);
  });

  test("keeps a paused pull unchanged even after time passes", () => {
    const paused = { ...runningRide, deadline: null, remaining: 12_000 };

    expect(advanceRide(paused, 300_000)).toBe(paused);
    expect(remainingTime(paused, 300_000)).toBe(12_000);
  });

  test("starts the next active rider's full pull on a manual handoff", () => {
    expect(cutPull(runningRide, 90_000)).toEqual({
      ...runningRide,
      riders: [second, first, skipped],
      deadline: 120_000,
      remaining: 30_000,
      total: 30_000,
    });
  });

  test("clears the timer when no active riders remain", () => {
    expect(setLine(runningRide, [skipped], 90_000)).toEqual({
      ...runningRide,
      riders: [skipped],
      deadline: null,
      remaining: 0,
      total: 0,
    });
  });

  test("keeps elapsed time when the active pull is extended", () => {
    const extended = changeDuration(runningRide, first.id, 55, 90_000);

    expect(extended).toMatchObject({
      deadline: 110_000,
      remaining: 20_000,
      total: 55_000,
    });
    expect(extended.riders[0].seconds).toBe(55);
    expect(runningRide.riders[0].seconds).toBe(45);
  });

  test("advances immediately if an edited pull has already expired", () => {
    const shortened = changeDuration(runningRide, first.id, 30, 95_000);

    expect(shortened.riders.map(({ id }) => id)).toEqual([
      "second",
      "first",
      "skipped",
    ]);
    expect(shortened.deadline).toBe(125_000);
  });

  test("uses the same rider again after a solo pull", () => {
    const solo = { ...runningRide, riders: [first, skipped] };

    expect(advanceRide(solo, 100_000)).toMatchObject({
      riders: [first, skipped],
      deadline: 145_000,
    });
  });
});

describe("Copenhagen event times", () => {
  test.each([
    ["2026-01-15T19:00", "2026-01-15T18:00:00Z"],
    ["2026-07-16T19:00", "2026-07-16T17:00:00Z"],
  ])("round-trips %s to the correct UTC instant", (local, utc) => {
    const timestamp = Date.parse(utc);

    expect(parseEventInput(local)).toBe(timestamp);
    expect(eventInput(timestamp)).toBe(local);
  });

  test("rejects a time skipped when daylight saving begins", () => {
    expect(parseEventInput("2026-03-29T02:30")).toBeNull();
  });

  test("uses the earlier instant when an autumn clock time occurs twice", () => {
    expect(parseEventInput("2026-10-25T02:30")).toBe(
      Date.parse("2026-10-25T00:30:00Z"),
    );
  });

  test("rolls the event into next week at Thursday's start time", () => {
    const event = Date.parse("2026-03-26T18:00:00Z");

    expect(nextThursday(event - 1)).toBe(event);
    expect(nextThursday(event)).toBe(Date.parse("2026-04-02T17:00:00Z"));
  });
});

test("keeps a Thursday start time across the daylight saving change", () => {
  const winterStart = Date.parse("2026-03-26T18:45:00Z");
  const summerStart = Date.parse("2026-04-02T17:45:00Z");
  const ride = { ...runningRide, eventAt: winterStart, thursdayTime: "19:45" };

  expect(nextThursday(winterStart - 1, "19:45")).toBe(winterStart);
  expect(scheduledEventAt(ride, winterStart)).toBe(winterStart);
  expect(scheduledEventAt(ride, winterStart + 59_999)).toBe(winterStart);
  expect(scheduledEventAt(ride, winterStart + 60_000)).toBe(summerStart);
});
