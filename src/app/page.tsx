import { Suspense } from "react";
import { TeamLogin } from "@/components/team-login/team-login";
import { TeamPanel } from "@/components/team-panel/team-panel";
import { signedInTeam } from "@/lib/team-session";
import { getTeam } from "@/lib/team-store";
import styles from "./page.module.css";

const Dashboard = async () => {
  let team: Awaited<ReturnType<typeof getTeam>>;
  try {
    const id = await signedInTeam();
    team = id === null ? null : await getTeam(id);
  } catch {
    return (
      <p className={styles.teamStatus} role="alert">
        Could not load the team. Try again.
      </p>
    );
  }
  return team ? <TeamPanel initialTeam={team} /> : <TeamLogin />;
};

const Home = () => (
  <main className={styles.dashboard}>
    <header className={styles.header}>
      <span className={styles.mark} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <h1>
        Valhalla <span>TTT</span>
      </h1>
    </header>
    <Suspense
      fallback={
        <p className={styles.teamStatus} role="status">
          Loading…
        </p>
      }
    >
      <Dashboard />
    </Suspense>
  </main>
);

export default Home;
