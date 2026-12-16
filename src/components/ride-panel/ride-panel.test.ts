/** @jest-environment jsdom */

import { expect, jest, test } from "@jest/globals";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createElement, useState } from "react";
import { riderColorNames } from "@/lib/rider-colors";
import type { Ride } from "@/lib/rotation";
import { RidePanel } from "./ride-panel";

const currentTime = 90_000;
const leader = { id: "alice", name: "Alice", seconds: 45, active: true };
const next = { id: "sam", name: "Sam", seconds: 30, active: true };
const runningRide: Ride = {
  riders: [leader, next],
  deadline: 100_000,
  remaining: 45_000,
  total: 45_000,
  eventAt: null,
};

const renderPanel = (initialRide = runningRide) => {
  const clock = jest.spyOn(Date, "now").mockReturnValue(currentTime);
  const save = jest.fn<(ride: Ride) => void>();
  const Panel = () => {
    const [ride, setRide] = useState(initialRide);
    return createElement(RidePanel, {
      savedRide: ride,
      busy: false,
      error: null,
      onSave: async (updated) => {
        save(updated);
        setRide(updated);
        return true;
      },
    });
  };

  render(createElement(Panel));
  const duration = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Pull time for Alice in seconds",
  });
  const timer = screen.getByRole("timer", {
    name: "Time left on the current pull",
  });
  return { duration, timer, save, clock };
};

test("updates a running pull from the rider row when Enter is pressed", async () => {
  const { duration, timer, save } = renderPanel();

  expect(duration.inputMode).toBe("numeric");
  expect(duration.value).toBe("45");
  await waitFor(() => expect(timer.textContent).toBe("00:10"));

  act(() => duration.focus());
  fireEvent.change(duration, { target: { value: "55" } });
  expect(save).not.toHaveBeenCalled();
  fireEvent.keyDown(duration, { key: "Enter" });

  await waitFor(() => expect(timer.textContent).toBe("00:20"));
  expect(duration.value).toBe("55");
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledWith({
    ...runningRide,
    riders: [{ ...leader, seconds: 55 }, next],
    deadline: 110_000,
    remaining: 20_000,
    total: 55_000,
  });
});

test("rejects non-digit and out-of-range edits in the rider row", async () => {
  const { duration, timer, save } = renderPanel();
  await waitFor(() => expect(timer.textContent).toBe("00:10"));

  for (const value of ["abc", "4e2", "5.5", "-1"]) {
    fireEvent.change(duration, { target: { value } });
    expect(duration.value).toBe("45");
  }
  for (const value of ["", "0", "600"]) {
    fireEvent.change(duration, { target: { value } });
    fireEvent.blur(duration);
    expect(duration.value).toBe("45");
  }

  expect(save).not.toHaveBeenCalled();
  expect(timer.textContent).toBe("00:10");
});

test("starts the first active rider when the event countdown reaches zero, then honors pause", async () => {
  const eventAt = currentTime + 1_000;
  const waitingRide: Ride = {
    ...runningRide,
    riders: [{ ...next, active: false }, leader],
    deadline: null,
    eventAt,
  };
  const { clock, save, timer } = renderPanel(waitingRide);
  const countdown = screen.getByRole("timer", {
    name: "Time until the event starts",
  });

  await waitFor(() =>
    expect(countdown.textContent).toBe("00Hours00Minutes01Seconds"),
  );
  expect(screen.getByRole("button", { name: "Start timer" })).toBeDefined();
  expect(save).not.toHaveBeenCalled();

  clock.mockReturnValue(eventAt);
  act(() => document.dispatchEvent(new Event("visibilitychange")));

  const pause = screen.getByRole("button", { name: "Pause timer" });
  expect(countdown.textContent).toBe("00Hours00Minutes00Seconds");
  expect(timer.textContent).toBe("00:45");
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenLastCalledWith({
    ...waitingRide,
    deadline: eventAt + 45_000,
  });

  clock.mockReturnValue(eventAt + 1_000);
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  expect(timer.textContent).toBe("00:44");
  fireEvent.click(pause);

  clock.mockReturnValue(eventAt + 2_000);
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  expect(screen.getByRole("button", { name: "Start timer" })).toBeDefined();
  expect(timer.textContent).toBe("00:44");
  expect(save).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenLastCalledWith({
    ...waitingRide,
    remaining: 44_000,
  });
});

test("does not start an expired event when opening a stopped rotation", async () => {
  const { save } = renderPanel({
    ...runningRide,
    deadline: null,
    eventAt: currentTime - 1_000,
  });

  await screen.findByText("Event start time reached");
  expect(screen.getByRole("button", { name: "Start timer" })).toBeDefined();
  expect(save).not.toHaveBeenCalled();
});

const mockDialogs = () => {
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.showModal = () => {
      dialog.open = true;
    };
    dialog.close = () => {
      dialog.open = false;
      fireEvent(dialog, new Event("close"));
    };
  }
};

test("only shows manual reorder controls in Manage riders", async () => {
  const { save } = renderPanel();
  const order = screen.getByRole("list", { name: "Active rider order" });
  expect(within(order).queryByRole("button", { name: /^Move / })).toBeNull();

  mockDialogs();
  fireEvent.click(screen.getByRole("button", { name: "Manage riders" }));
  const manager = screen.getByRole("dialog", { name: "Manage riders" });
  fireEvent.click(within(manager).getByRole("button", { name: "Move Sam up" }));

  await waitFor(() =>
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({ riders: [next, leader] }),
    ),
  );
});

test("rejoins in the same part of the lineup after the leader changes", async () => {
  const waiting = { id: "kim", name: "Kim", seconds: 30, active: true };
  const last = { id: "lee", name: "Lee", seconds: 30, active: true };
  const { save } = renderPanel({
    ...runningRide,
    riders: [leader, next, waiting, last],
  });

  fireEvent.click(screen.getByRole("button", { name: "Sit Sam out" }));
  expect(save).toHaveBeenLastCalledWith(
    expect.objectContaining({
      riders: [leader, { ...next, active: false }, waiting, last],
      deadline: runningRide.deadline,
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Next rider" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Rejoin rotation with Sam" }),
  );

  await waitFor(() =>
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({ riders: [waiting, last, leader, next] }),
    ),
  );
});

test("lists eight colors and swaps an occupied color between riders", async () => {
  const { save } = renderPanel({
    ...runningRide,
    riders: [
      { ...leader, color: "Red" },
      { ...next, color: "Blue" },
    ],
  });
  mockDialogs();
  fireEvent.click(
    screen.getByRole("button", { name: "Change color for Alice: Red" }),
  );
  const dialog = screen.getByRole("dialog", { name: "Rider color" });
  expect(dialog.querySelectorAll("li")).toHaveLength(8);
  fireEvent.click(screen.getByRole("button", { name: /Blue.*Swap with Sam/ }));

  await waitFor(() => expect(dialog.hasAttribute("open")).toBe(false));
  expect(save).toHaveBeenLastCalledWith({
    ...runningRide,
    riders: [
      { ...leader, color: "Blue" },
      { ...next, color: "Red" },
    ],
  });
  expect(
    screen.getByRole("button", { name: "Change color for Alice: Blue" }),
  ).toBeDefined();
});

test("assigns the last unused color and prevents adding a ninth rider", async () => {
  const roster = riderColorNames
    .slice(0, -1)
    .map((color, index) =>
      index === 0
        ? { ...leader, color }
        : { ...next, id: String(index), name: "Rider " + index, color },
    );
  const { save } = renderPanel({ ...runningRide, riders: roster });
  mockDialogs();
  fireEvent.click(screen.getByRole("button", { name: "Manage riders" }));
  fireEvent.click(screen.getByRole("button", { name: "Add rider" }));
  fireEvent.change(screen.getByLabelText("Rider name"), {
    target: { value: "Eighth rider" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add rider" }));

  await screen.findByText("A team can have at most eight riders.");
  expect(save).toHaveBeenCalledTimes(1);
  const added = save.mock.calls[0][0].riders.at(-1);
  expect(added).toMatchObject({ name: "Eighth rider", color: "White" });
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Add rider" })
      .disabled,
  ).toBe(true);
});

test("saves a Thursday time and updates the event countdown", async () => {
  const { clock, save } = renderPanel({
    ...runningRide,
    deadline: null,
    eventAt: Date.parse("2026-01-15T18:00:00Z"),
    thursdayTime: "19:00",
  });
  const now = Date.parse("2026-01-15T18:00:00Z");
  clock.mockReturnValue(now - 1_000);
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  mockDialogs();
  fireEvent.click(screen.getByRole("button", { name: "Edit time" }));
  const time = screen.getByLabelText<HTMLInputElement>(
    "Thursday start time in Copenhagen time",
  );
  expect(time.value).toBe("19:00");
  fireEvent.change(time, { target: { value: "19:45" } });
  fireEvent.click(screen.getByRole("button", { name: "Save time" }));

  await waitFor(() =>
    expect(save).toHaveBeenLastCalledWith({
      ...runningRide,
      deadline: null,
      eventAt: Date.parse("2026-01-15T18:45:00Z"),
      thursdayTime: "19:45",
    }),
  );
  expect(
    screen.getByRole("timer", { name: "Time until the event starts" })
      .textContent,
  ).toBe("00Hours45Minutes01Seconds");
});
