import type { RiderColor } from "./rider-colors";

export type Rider = {
  id: string;
  name: string;
  seconds: number;
  active: boolean;
  color?: RiderColor;
};

export type Ride = {
  riders: Rider[];
  deadline: number | null;
  remaining: number;
  total: number;
  eventAt: number | null;
  thursdayTime?: string;
};

const copenhagenInput = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Copenhagen",
  dateStyle: "short",
  timeStyle: "short",
});

export const eventInput = (time: number) => {
  return copenhagenInput.format(time).replace(" ", "T");
};

export const parseEventInput = (value: string) => {
  const wallTime = Date.parse(value + "Z");

  // Denmark uses UTC+2 in summer and UTC+1 in winter.
  for (const offset of [2, 1]) {
    const candidate = wallTime - offset * 3_600_000;
    if (Number.isFinite(candidate) && eventInput(candidate) === value) {
      return candidate;
    }
  }

  return null;
};

export const defaultThursdayTime = "19:00";

export const isThursdayTime = (value: unknown): value is string =>
  typeof value === "string" && /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);

export const nextThursday = (now: number, time = defaultThursdayTime) => {
  const date = new Date(eventInput(now).slice(0, 10) + "T" + time + "Z");
  date.setUTCDate(date.getUTCDate() + ((4 - date.getUTCDay() + 7) % 7));

  const eventAt = parseEventInput(date.toISOString().slice(0, 16))!;
  if (eventAt > now) {
    return eventAt;
  }

  date.setUTCDate(date.getUTCDate() + 7);
  return parseEventInput(date.toISOString().slice(0, 16))!;
};

export const scheduledEventAt = (ride: Ride, now: number) => {
  if (!ride.thursdayTime) {
    return ride.eventAt;
  }

  // Keep the zero display and the start cue on the current race before rolling forward.
  const occurrence = nextThursday(now - 60_000, ride.thursdayTime);
  return Math.max(ride.eventAt ?? occurrence, occurrence);
};

export const initialRide: Ride = {
  riders: ["Gaz", "Stefan", "Yannick", "Steve"].map((name) => ({
    id: name.toLowerCase(),
    name,
    seconds: 60,
    active: true,
  })),
  deadline: null,
  remaining: 60_000,
  total: 60_000,
  eventAt: null,
};

export const remainingTime = (ride: Ride, now: number) => {
  return ride.deadline === null
    ? ride.remaining
    : Math.max(0, ride.deadline - now);
};

export const changeDuration = (
  ride: Ride,
  id: string,
  seconds: number,
  now: number,
): Ride => {
  const rider = ride.riders.find((entry) => entry.id === id);
  if (!rider || rider.seconds === seconds) {
    return ride;
  }

  const riders = ride.riders.map((entry) =>
    entry.id === id ? { ...entry, seconds } : entry,
  );
  if (ride.riders.find((entry) => entry.active)?.id !== id) {
    return { ...ride, riders };
  }

  const adjustment = (seconds - rider.seconds) * 1000;
  const total = ride.total + adjustment;
  const remaining = remainingTime(ride, now) + adjustment;
  const running = ride.deadline !== null;

  if (remaining <= 0) {
    const next = advanceRide({ ...ride, riders, deadline: now }, now);
    return running ? next : { ...next, deadline: null };
  }

  return {
    ...ride,
    riders,
    total,
    remaining,
    deadline: running ? now + remaining : null,
  };
};

export const setLine = (ride: Ride, riders: Rider[], now: number) => {
  const previous = ride.riders.find((rider) => rider.active);
  const front = riders.find((rider) => rider.active);
  if (previous?.id === front?.id) {
    return { ...ride, riders };
  }

  const total = (front?.seconds ?? 0) * 1000;
  return {
    ...ride,
    riders,
    total,
    remaining: total,
    deadline: front && ride.deadline !== null ? now + total : null,
  };
};

const rotateToRider = (riders: Rider[], front: Rider) => {
  // Rotate the full lineup so riders sitting out keep their place between turns.
  const index = riders.indexOf(front);
  return [...riders.slice(index), ...riders.slice(0, index)];
};

export const cutPull = (ride: Ride, now: number) => {
  const [, next] = ride.riders.filter((rider) => rider.active);
  return next ? setLine(ride, rotateToRider(ride.riders, next), now) : ride;
};

export const advanceRide = (ride: Ride, now: number): Ride => {
  if (ride.deadline === null || ride.deadline > now) {
    return ride;
  }

  const active = ride.riders.filter((rider) => rider.active);
  if (!active.length) {
    return ride;
  }

  let deadline = ride.deadline;
  const cycle = active.reduce(
    (duration, rider) => duration + rider.seconds * 1000,
    0,
  );
  deadline += Math.floor((now - deadline) / cycle) * cycle;

  let total = 0;
  while (deadline <= now) {
    active.push(active.shift()!);
    total = active[0].seconds * 1000;
    deadline += total;
  }

  return {
    ...ride,
    riders: rotateToRider(ride.riders, active[0]),
    deadline,
    total,
    remaining: total,
  };
};
