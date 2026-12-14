import { useEffect, useRef, useState } from "react";

type SoundState = "off" | "on" | "muted" | "unavailable";

const pullTones = {
  tick: { frequency: 740, duration: 0.095 },
  final: { frequency: 1100, duration: 0.26 },
};

const eventTones = {
  tick: { frequency: 560, duration: 0.12 },
  final: { frequency: 1500, duration: 0.55 },
};

const scheduleBeep = (
  audio: AudioContext,
  start: number,
  tone: { frequency: number; duration: number },
) => {
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  const end = start + tone.duration;

  oscillator.type = "triangle";
  oscillator.frequency.value = tone.frequency;
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(0.18, start + 0.01);
  volume.gain.linearRampToValueAtTime(0, end);
  oscillator.connect(volume);
  volume.connect(audio.destination);
  oscillator.onended = () => {
    oscillator.disconnect();
    volume.disconnect();
  };
  oscillator.start(start);
  oscillator.stop(end);
  return oscillator;
};

const scheduleCountdown = (
  context: AudioContext,
  deadline: number,
  tones: typeof pullTones,
  now: number,
  skipCurrentSecond = false,
) => {
  const audioNow = context.currentTime;
  const currentSecond = Math.ceil((deadline - now) / 1000);
  const cues: { oscillator: OscillatorNode; at: number; start: number }[] = [];

  for (let second = 10; second >= 0; second--) {
    const at = deadline - second * 1000;
    if (
      at < now &&
      (second !== currentSecond || second === 0 || skipCurrentSecond)
    ) {
      continue;
    }
    const start = audioNow + Math.max(0, at - now) / 1000;
    const tone = second === 0 ? tones.final : tones.tick;
    cues.push({ oscillator: scheduleBeep(context, start, tone), at, start });
  }

  return () => {
    const time = Date.now();
    for (const { oscillator, at, start } of cues) {
      // A render at zero must not cut off the cue that is about to play.
      if (at > time || (start > context.currentTime && time - at > 100)) {
        oscillator.stop();
      }
    }
  };
};

export const usePullSound = (
  deadline: number | null,
  eventAt: number | null,
) => {
  const audio = useRef<AudioContext | null>(null);
  const previousDeadline = useRef<number | null>(null);
  const [sound, setSound] = useState<SoundState>("off");

  const enableSound = async () => {
    try {
      const context = (audio.current ??= new AudioContext());
      await context.resume();
      if (audio.current === context) {
        setSound("on");
      }
    } catch {
      setSound("unavailable");
    }
  };

  const toggleSound = () => {
    if (sound === "on") {
      setSound("muted");
    } else {
      void enableSound();
    }
  };

  useEffect(() => {
    const previous = previousDeadline.current;
    previousDeadline.current = deadline;
    const context = audio.current;
    if (sound !== "on" || !context || deadline === null) {
      return;
    }

    const now = Date.now();
    const justRotated =
      previous !== null &&
      previous !== deadline &&
      now >= previous &&
      now - previous < 1000;
    const justStarted =
      eventAt !== null && now >= eventAt && now - eventAt < 1000;
    return scheduleCountdown(
      context,
      deadline,
      pullTones,
      now,
      justRotated || justStarted,
    );
  }, [deadline, eventAt, sound]);

  useEffect(() => {
    const context = audio.current;
    if (sound !== "on" || !context || eventAt === null) {
      return;
    }

    return scheduleCountdown(context, eventAt, eventTones, Date.now());
  }, [eventAt, sound]);

  useEffect(
    () => () => {
      const context = audio.current;
      audio.current = null;
      if (context && context.state !== "closed") {
        void context.close();
      }
    },
    [],
  );

  return { sound, enableSound, toggleSound };
};
