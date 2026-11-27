/** Shared logic for the attitude tests (Leader Attitude, Team Member Attitude):
 *  every answer belongs to one of 5 levels, the score is the average level. */

export interface AttitudeLevel {
  level: number;
  name: string;
  quote: string;
}

export interface AttitudeQuestion {
  key: string;
  text: string;
  /** Within a question every answer has its own level */
  answers: { text: string; level: number }[];
}

export interface AttitudeReflection {
  min: number;
  max: number;
  question: string;
  goal: string;
}

export interface AttitudeDef {
  /** Stored in ft_skill_tests.test */
  key: "leader_attitude" | "member_attitude";
  name: string;
  /** Route segment under /selfdev, e.g. "leader" or "member" */
  route: "leader" | "member";
  /** Name of the overview page, e.g. "Team Leader Test" */
  parent: string;
  source: "team_play" | "leader_play";
  intro: string;
  levels: AttitudeLevel[];
  questions: AttitudeQuestion[];
  reflections: AttitudeReflection[];
}

export const BANDS = [
  { min: 1, max: 1.8 },
  { min: 1.8, max: 2.8 },
  { min: 2.8, max: 3.8 },
  { min: 3.8, max: 4.8 },
  { min: 4.8, max: 5 },
];
export type Band = (typeof BANDS)[number];

/** min ≤ score < max; a score of exactly 5 belongs to the last band */
export const bandOf = (score: number): Band => BANDS.find((b) => score >= b.min && (score < b.max || (b.max === 5 && score <= 5))) ?? BANDS[0];

export const reflectionsFor = (def: AttitudeDef, band: Band) => def.reflections.filter((r) => r.min === band.min && r.max === band.max);

const fmt = (n: number) => String(n).replace(".", ",");
export const bandLabel = (b: Band) => `${fmt(b.min)} – ${fmt(b.max)}`;

export function attitudeScore(def: AttitudeDef, answers: Record<string, number>): number | null {
  const v = def.questions.map((q) => answers[q.key]).filter((x): x is number => typeof x === "number");
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export function attitudeSpread(def: AttitudeDef, answers: Record<string, number>) {
  return def.levels.map((l) => ({ level: l.level, count: def.questions.filter((q) => answers[q.key] === l.level).length }));
}

export const levelOfScore = (def: AttitudeDef, score: number) => def.levels[Math.min(4, Math.max(0, Math.round(score) - 1))];
