import { nextThursday, type Ride } from "@/app/rotation";

export type TeamSummary = {
  id: number;
  name: string;
};

export type Team = TeamSummary & {
  revision: number;
  ride: Ride;
};

export const newTeamRide = (now: number): Ride => {
  return {
    riders: [],
    deadline: null,
    remaining: 0,
    total: 0,
    eventAt: nextThursday(now),
  };
};
