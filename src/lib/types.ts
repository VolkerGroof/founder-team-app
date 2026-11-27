export type Chapter = "mission" | "collab" | "truth" | "decisions";
export type DecisionType = "agreed" | "disagree_commit" | "spike";
export type ItemStatus = "experiment" | "habit";
export type Category = "praise" | "experiment" | "tension" | "news" | "personal";
export type SessionType =
  | "weekly_hygiene"
  | "honest_sharing"
  | "open_selfwork"
  | "feedback"
  | "self"
  | "deciding"
  | "playbook_setup"
  | "insult_resolution"
  | "delegation_poker";
export type Recurrence = "none" | "weekly" | "biweekly" | "monthly" | "six_weeks";

export interface Team {
  id: string;
  name: string;
  join_code: string;
  created_by: string | null;
  created_at: string;
}

export interface Member {
  user_id: string;
  display_name: string;
  avatar_url?: string | null;
  joined_at: string;
}

export interface PlaybookItem {
  id: string;
  team_id: string;
  chapter: Chapter;
  title: string;
  body: string;
  status: ItemStatus;
  active: boolean;
  decision_type?: DecisionType | null;
  source_question_key: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlaybookVersion {
  id: string;
  item_id: string;
  title: string;
  body: string;
  status: ItemStatus;
  active: boolean;
  changed_by: string | null;
  changed_at: string;
}

export interface PlaybookAnswer {
  id: string;
  user_id: string;
  chapter: Chapter;
  question_key: string;
  answer: string;
}

export interface Poker {
  id: string;
  team_id: string;
  kind: "delegation" | "tolerance";
  chapter: Chapter | null;
  session_id: string | null;
  topic: string;
  context: string;
  round: number;
  revealed: boolean;
  agreed_value: number | null;
  playbook_item_id: string | null;
  created_by: string | null;
  created_at: string;
}

export interface PokerVote {
  poker_id: string;
  user_id: string;
  round: number;
  value: number;
}

export interface ReflectionItem {
  id: string;
  team_id: string;
  user_id: string;
  question: string;
  /** Why you reflect on it (e.g. from the Leader Attitude test) */
  goal?: string;
  source: "team_play" | "leader_play" | "freestyle";
  active: boolean;
  created_at: string;
  retired_at: string | null;
}

export interface JournalEntry {
  id: string;
  team_id: string;
  user_id: string;
  entry_date: string;
  category: Category;
  body: string;
  noticed: string;
  effect: string;
  wish: string;
  about_user_id: string | null;
  playbook_item_id: string | null;
  reflection_item_id: string | null;
  is_learning: boolean;
  context_label: string;
  revealed_at: string | null;
  revealed_session_id: string | null;
  resolved: boolean;
  resolution: string;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Session {
  id: string;
  team_id: string;
  type: SessionType;
  title: string;
  topic: string;
  playbook: string | null;
  scheduled_at: string;
  duration_min: number;
  series_id: string | null;
  recurrence: Recurrence;
  is_private: boolean;
  created_by: string | null;
  status: "scheduled" | "live" | "done";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  outcome: Record<string, any> | null;
  created_at: string;
}

export interface DecisionInput {
  id: string;
  session_id: string;
  user_id: string;
  situation: string;
  factors: string;
  proposals: string;
  rationale: string;
  updated_at: string;
}

export interface DecisionComment {
  id: string;
  input_id: string;
  session_id: string;
  user_id: string;
  body: string;
  created_at: string;
}

export interface DecisionAlternative {
  id: string;
  session_id: string;
  round: number;
  text: string;
  is_status_quo: boolean;
  created_by: string | null;
  created_at: string;
}

export interface DecisionVote {
  alternative_id: string;
  session_id: string;
  round: number;
  user_id: string;
  points: number;
  explanation: string;
}

export interface ItemSituation {
  id: string;
  item_id: string;
  team_id: string;
  title: string;
  description: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReflectionLearning {
  id: string;
  team_id: string;
  user_id: string;
  reflection_item_id: string;
  learnings: string;
  gains: string;
  created_at: string;
  updated_at: string;
}

export interface SkillTest {
  id: string;
  team_id: string;
  subject_id: string;
  reviewer_id: string;
  test: "player" | "leader" | "leader_attitude" | "leader_skills" | "member_attitude" | "member_behavior";
  request_id: string | null;
  answers: Record<string, number>;
  status: "requested" | "done" | "declined";
  created_at: string;
  completed_at: string | null;
}
