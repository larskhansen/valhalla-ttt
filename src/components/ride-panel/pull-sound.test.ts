/** @jest-environment jsdom */

import { expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { usePullSound } from "./pull-sound";

const oscillator = () => ({
  frequency: { value: 0 },
  connect: jest.fn(),
  disconnect: jest.fn(),
  start: jest.fn<(at: number) => void>(),
  stop: jest.fn<(at?: number) => void>(),
});

test("schedules ten one-second race cues and a distinct start signal at zero", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(window, "AudioContext");
  const audio = {
    currentTime: 5,
    resume: jest.fn(async () => {}),
    close: jest.fn(async () => {}),
    createOscillator: jest.fn(oscillator),
    createGain: () => ({
      connect: jest.fn(),
      gain: { setValueAtTime: jest.fn(), linearRampToValueAtTime: jest.fn() },
    }),
  };
  Object.defineProperty(window, "AudioContext", {
    configurable: true,
    value: jest.fn(() => audio),
  });
  jest.spyOn(Date, "now").mockReturnValue(100_000);
  const { result, unmount } = renderHook(() => usePullSound(null, 110_000));

  try {
    expect(audio.createOscillator).not.toHaveBeenCalled();
    await act(async () => result.current.enableSound());
    expect(audio.createOscillator).toHaveBeenCalledTimes(11);
    const cues = audio.createOscillator.mock.results.flatMap((result) =>
      result.type === "return" ? [result.value] : [],
    );
    expect(cues.map((cue) => cue.start.mock.calls[0][0])).toEqual(
      Array.from({ length: 11 }, (_, i) => 5 + i),
    );
    expect(
      new Set(cues.slice(0, -1).map(({ frequency }) => frequency.value)).size,
    ).toBe(1);
    expect(cues[10].frequency.value).toBeGreaterThan(cues[9].frequency.value);
    expect(cues[10].stop.mock.calls[0][0]).toBeCloseTo(15.55);
  } finally {
    unmount();
    if (descriptor) {
      Object.defineProperty(window, "AudioContext", descriptor);
    } else {
      Reflect.deleteProperty(window, "AudioContext");
    }
  }
});
