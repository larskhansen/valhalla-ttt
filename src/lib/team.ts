import type { Ride } from "./rotation";

export type TeamSummary = {
  id: number;
  name: string;
};

export type Team = TeamSummary & {
  revision: number;
  ride: Ride;
};
