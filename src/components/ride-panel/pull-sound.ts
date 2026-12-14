import { useEffect, useRef, useState } from "react";

type SoundState = "off" | "on" | "muted" | "unavailable";

const scheduleBeep = (
  audio: AudioContext,
  start: number,
  isHandoff: boolean,
) => {
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  const end = start + (isHandoff ? 0.26 : 0.095);

  oscillator.type = "triangle";
  oscillator.frequency.value = isHandoff ? 1100 : 740;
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

export const usePullSound = (deadline: number | null) => {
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
    const audioNow = context.currentTime;
    const currentSecond = Math.ceil((deadline - now) / 1000);
    const justRotated =
      previous !== null &&
      previous !== deadline &&
      now >= previous &&
      now - previous < 1000;
    const cues: { oscillator: OscillatorNode; at: number; start: number }[] =
      [];

    for (let second = 10; second >= 0; second--) {
      const at = deadline - second * 1000;
      // Play the displayed second on start or resume, without replaying earlier cues.
      // At an automatic handoff, the previous pull's zero takes that beat.
      if (
        at < now &&
        (second !== currentSecond || second === 0 || justRotated)
      ) {
        continue;
      }
      const start = audioNow + Math.max(0, at - now) / 1000;
      cues.push({
        oscillator: scheduleBeep(context, start, second === 0),
        at,
        start,
      });
    }

    return () => {
      const time = Date.now();
      for (const { oscillator, at, start } of cues) {
        // The timer can rotate on the same frame the audio clock plays zero.
        if (at > time || (start > context.currentTime && time - at > 100)) {
          oscillator.stop();
        }
      }
    };
  }, [deadline, sound]);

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
