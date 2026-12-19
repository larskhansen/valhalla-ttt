import type { Rider } from "./rotation";

export const riderColors = {
  Red: "#DB2833",
  Blue: "#1554CE",
  Yellow: "#F9D719",
  Green: "#008A46",
  Orange: "#F58220",
  Purple: "#7026A8",
  Pink: "#F58ABB",
  White: "#FFFFFF",
  Black: "#000000",
  Turquoise: "#24D8CD",
} as const;

export type RiderColor = keyof typeof riderColors;

export const riderColorNames = Object.keys(riderColors) as RiderColor[];
export const maxRiders = 8;

export const isRiderColor = (value: unknown): value is RiderColor =>
  typeof value === "string" && Object.hasOwn(riderColors, value);

export const availableRiderColor = (riders: Rider[]) =>
  riderColorNames.find((color) =>
    riders.every((rider) => rider.color !== color),
  );

export const assignRiderColors = (riders: Rider[]) => {
  const used = new Set(riders.map(({ color }) => color));
  return riders.map((rider) => {
    if (rider.color) {
      return rider;
    }
    const color = riderColorNames.find((candidate) => !used.has(candidate));
    if (!color) {
      return rider;
    }
    used.add(color);
    return { ...rider, color };
  });
};
