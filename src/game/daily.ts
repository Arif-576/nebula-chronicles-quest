// Rotating daily challenges. Objective is deterministic per UTC date so
// every pilot sees the same challenge and the daily leaderboard is fair.

export type DailyChallenge = {
  id: string;           // stable per day
  day: string;          // YYYY-MM-DD UTC
  title: string;
  desc: string;
  target: number;
  metric: "score" | "wave" | "bosses" | "kills";
  rewardDiamonds: number;
  rewardCoins: number;
};

const POOL: Omit<DailyChallenge, "id" | "day" | "rewardDiamonds" | "rewardCoins">[] = [
  { title: "SCORE HUNTER",  desc: "Score 7,500 in a single run.",   target: 7500,  metric: "score" },
  { title: "DEEP DIVER",    desc: "Reach Level 10 in one run.",      target: 10,    metric: "wave"  },
  { title: "BOSS SLAYER",   desc: "Down 3 Sovereign bosses today.",  target: 3,     metric: "bosses"},
  { title: "SWARM CULLER",  desc: "Destroy 200 enemies today.",      target: 200,   metric: "kills" },
  { title: "SPEED RUNNER",  desc: "Score 5,000 before Level 6.",     target: 5000,  metric: "score" },
  { title: "APEX PILOT",    desc: "Reach Level 15 in one run.",      target: 15,    metric: "wave"  },
  { title: "OVERKILL",      desc: "Score 15,000 in a single run.",   target: 15000, metric: "score" },
];

// Cheap deterministic hash → integer
function hash(str: string) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function utcDay(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function todayChallenge(now = new Date()): DailyChallenge {
  const day = utcDay(now);
  const idx = hash(day) % POOL.length;
  const base = POOL[idx];
  // Reward scales with difficulty of the objective
  const diff = base.metric === "score" ? base.target / 2500
             : base.metric === "wave"  ? base.target / 2
             : base.metric === "bosses" ? base.target * 4
             : base.target / 25;
  return {
    ...base,
    day,
    id: `${day}-${base.metric}-${base.target}`,
    rewardDiamonds: Math.max(10, Math.round(diff * 2)),
    rewardCoins: Math.max(120, Math.round(diff * 40)),
  };
}

// Was the run enough to complete today's challenge?
export function runCompleted(
  ch: DailyChallenge,
  run: { score: number; wave: number; bosses: number; kills: number },
): boolean {
  const v = ch.metric === "score" ? run.score
          : ch.metric === "wave"  ? run.wave
          : ch.metric === "bosses" ? run.bosses
          : run.kills;
  return v >= ch.target;
}

// Local per-user tracking (kills/bosses/plays) that spans multiple runs in a day.
// Persisted in localStorage keyed by user + day, so if the user closes the tab
// today's counters resume tomorrow-safe.
export type DailyProgress = { kills: number; bosses: number; runs: number; bestScore: number; bestWave: number; claimed: boolean };

function key(userId: string, day: string) { return `nebular_daily_${userId}_${day}`; }

export function loadDailyProgress(userId: string): DailyProgress {
  if (typeof window === "undefined") return blank();
  try {
    const raw = localStorage.getItem(key(userId, utcDay()));
    return raw ? { ...blank(), ...JSON.parse(raw) } : blank();
  } catch { return blank(); }
}

export function saveDailyProgress(userId: string, p: DailyProgress) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key(userId, utcDay()), JSON.stringify(p));
}

function blank(): DailyProgress {
  return { kills: 0, bosses: 0, runs: 0, bestScore: 0, bestWave: 0, claimed: false };
}

export function progressValue(ch: DailyChallenge, p: DailyProgress): number {
  return ch.metric === "score" ? p.bestScore
       : ch.metric === "wave"  ? p.bestWave
       : ch.metric === "bosses" ? p.bosses
       : p.kills;
}