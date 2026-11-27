import type { Category, Chapter, DecisionType, ItemStatus, Recurrence, SessionType } from "./types";

export const APP_NAME = "Groof Founder Team App";

export const CHAPTERS: Record<Chapter, { name: string; description: string }> = {
  mission: { name: "Mission Game", description: "Why we are here, what we expect from each other, and how we work." },
  collab: { name: "Collab Game", description: "How we decide, work together, resolve conflicts and lead our people." },
  truth: { name: "Truth Game", description: "How we give and receive honest feedback." },
  decisions: { name: "Important Decisions", description: "Decisions from conflict resolutions: agreed solutions, disagree & commit, and spike experiments." },
};

export const CHAPTER_ORDER: Chapter[] = ["mission", "collab", "truth", "decisions"];
/** Chapters covered by the playbook setup session */
export const SETUP_CHAPTERS: Chapter[] = ["mission", "collab", "truth"];

export const DECISION_TYPES: Record<DecisionType, { label: string; className: string }> = {
  agreed: { label: "Agreed solution", className: "bg-emerald-100 text-emerald-800" },
  disagree_commit: { label: "Disagree & commit", className: "bg-amber-100 text-amber-800" },
  spike: { label: "Spike experiment", className: "bg-violet-100 text-violet-800" },
};

export const ITEM_STATUS: Record<ItemStatus, { label: string; className: string; hint: string }> = {
  experiment: {
    label: "Experiment",
    className: "bg-amber-100 text-amber-800",
    hint: "Appears in the daily journal run",
  },
  habit: { label: "Habit", className: "bg-emerald-100 text-emerald-800", hint: "Lived naturally. Not in the daily journal run" },
};

export const CATEGORIES: Record<
  Category,
  { label: string; group: "team" | "personal"; color: string; dot: string; description: string }
> = {
  praise: {
    label: "Praise",
    group: "team",
    color: "bg-emerald-50 border-emerald-200",
    dot: "bg-emerald-500",
    description: "Something a co-founder or the team did that you appreciate.",
  },
  experiment: {
    label: "Experiment",
    group: "team",
    color: "bg-amber-50 border-amber-200",
    dot: "bg-amber-500",
    description: "How an agreement in experiment status played out today.",
  },
  tension: {
    label: "Tension",
    group: "team",
    color: "bg-rose-50 border-rose-200",
    dot: "bg-rose-500",
    description: "What I noticed, what it does to me, what I wish.",
  },
  news: {
    label: "News",
    group: "team",
    color: "bg-sky-50 border-sky-200",
    dot: "bg-sky-500",
    description: "Something the team should know.",
  },
  personal: {
    label: "Personal",
    group: "personal",
    color: "bg-violet-50 border-violet-200",
    dot: "bg-violet-500",
    description: "Your answer to a reflection item, or a free personal note.",
  },
};

export const TEAM_CATEGORIES: Category[] = ["praise", "experiment", "tension", "news"];

export const REFLECTION_SOURCES = {
  team_play: "Team Player Skills",
  leader_play: "Team Leader Skills",
  freestyle: "Self defined",
} as const;

export type SkillTestKey = "player" | "leader";

export interface SkillStatement {
  key: string;
  /** How the founder rates themselves */
  self: string;
  /** How a co-founder rates them; {name} = the founder being reviewed */
  peer: string;
  /** Proposed reflection item when this skill scores low */
  proposition: string;
}

/** 1 = rarely … 5 = always */
export const SKILL_SCALE = [
  { value: 1, label: "Rarely" },
  { value: 2, label: "Sometimes" },
  { value: 3, label: "Often" },
  { value: 4, label: "Mostly" },
  { value: 5, label: "Always" },
];

/** PLACEHOLDER tests — the real content and propositions will be provided later. */
export const SKILL_TESTS: Record<
  SkillTestKey,
  { name: string; source: "team_play" | "leader_play"; description: string; intro: string; statements: SkillStatement[] }
> = {
  player: {
    name: "Team Player Skills",
    source: "team_play",
    description: "How you play together with your co-founders.",
    intro: "Take a short test to find reflection items for your team play or ask your peers for a review to get reflection items proposals.",
    statements: [
      { key: "p_badnews", self: "I share bad news early, even when it's uncomfortable.", peer: "{name} shares bad news early, even when it's uncomfortable.", proposition: "Have I shared what is really going on today?" },
      { key: "p_agreements", self: "I keep my agreements with my co-founders.", peer: "{name} keeps agreements with the co-founders.", proposition: "Have I kept my agreements today?" },
      { key: "p_listen", self: "I listen until the other has finished.", peer: "{name} listens until the other has finished.", proposition: "Did I really listen today?" },
      { key: "p_nasty", self: "I take on unpleasant tasks without being asked.", peer: "{name} takes on unpleasant tasks without being asked.", proposition: "Did I take on something nobody wanted to do?" },
      { key: "p_tensions", self: "I address tensions directly instead of avoiding them.", peer: "{name} addresses tensions directly instead of avoiding them.", proposition: "Did I address a tension directly today?" },
    ],
  },
  leader: {
    name: "Team Leader Skills",
    source: "leader_play",
    description: "How you lead your team and your company.",
    intro:
      "Take a short test to find reflection items for your team leader skills or ask your peers for a review to get reflection items proposals.",
    statements: [
      { key: "l_example", self: "I lead by example.", peer: "{name} leads by example.", proposition: "Have I led by example today?" },
      { key: "l_direction", self: "I give clear direction and priorities.", peer: "{name} gives clear direction and priorities.", proposition: "Was I clear about priorities today?" },
      { key: "l_delegate", self: "I delegate decisions and trust the outcome.", peer: "{name} delegates decisions and trusts the outcome.", proposition: "Did I let someone else decide today?" },
      { key: "l_feedback", self: "I give honest feedback to my team.", peer: "{name} gives honest feedback to the team.", proposition: "Did I give honest feedback today?" },
      { key: "l_pressure", self: "I stay calm and fair under pressure.", peer: "{name} stays calm and fair under pressure.", proposition: "How did I react under pressure today?" },
    ],
  },
};

export const SESSION_TYPES: Record<
  SessionType,
  { name: string; short: string; description: string; defaultMinutes: number; suggested: Recurrence; private?: boolean }
> = {
  weekly_hygiene: {
    name: "Weekly Hygiene",
    short: "Weekly",
    description:
      "Clear up the team journal together: speak out praise, review experiments, work through tensions one by one, share news.",
    defaultMinutes: 60,
    suggested: "weekly",
  },
  honest_sharing: {
    name: "Honest Sharing Training",
    short: "Honest Sharing",
    description:
      "Three sentence starters, 5 minutes each, while the others listen attentively without commenting or reacting. Learn to share what is, without acting out aggression.",
    defaultMinutes: 45,
    suggested: "biweekly",
  },
  open_selfwork: {
    name: "Open Selfwork Session",
    short: "Open Selfwork",
    description:
      "Work openly on yourself with your co-founders: one after another, share your reflection items with their learnings and gains, and tell what happened, how things are going and what your goal is. Optionally, each co-founder gives 2 minutes of feedback, advice and suggestions.",
    defaultMinutes: 90,
    suggested: "six_weeks",
  },
  feedback: {
    name: "Feedback Session",
    short: "Feedback",
    description:
      "Open feedback: what I noticed, how I think you can improve, without wishing. Only questions for understanding. No answers, no self-explanation.",
    defaultMinutes: 60,
    suggested: "monthly",
  },
  self: {
    name: "Self Session",
    short: "Self",
    description: "Alone: recap your personal journal, capture learnings and update your reflection items.",
    defaultMinutes: 30,
    suggested: "weekly",
    private: true,
  },
  deciding: {
    name: "Shared Deciding (Systemic Consensus)",
    short: "Deciding",
    description:
      "Find out what everybody thinks and find creative decisions together.",
    defaultMinutes: 90,
    suggested: "none",
  },
  playbook_setup: {
    name: "Playbook Setup",
    short: "Setup",
    description:
      "Mission, Collab and Truth Game: answer the questions alone, then turn everyone's answers into agreements together. Includes tolerance poker.",
    defaultMinutes: 120,
    suggested: "none",
  },
  delegation_poker: {
    name: "Delegation Poker",
    short: "Delegation Poker",
    description: "Clarify who decides what: play delegation poker (Management 3.0, 7 levels) on your decision areas.",
    defaultMinutes: 60,
    suggested: "none",
  },
  insult_resolution: {
    name: "Conflict & Insult Resolution",
    short: "Conflict / Insult",
    description: "Resolve contradicting opinions and wills with a creative, needs-based solution, or repair slights, snubs and insults through a guided conversation.",
    defaultMinutes: 45,
    suggested: "none",
  },
};

export const RECURRENCE: Record<Recurrence, string> = {
  none: "Once",
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
  six_weeks: "Every 6 weeks",
};

/** Management 3.0 delegation levels */
/** Management 3.0 delegation levels. Card images: Management 3.0 (management30.com/delegation-poker) */
export const DELEGATION_LEVELS = [
  { value: 1, name: "Tell", text: "I will tell them", img: "/delegation/level-1.png" },
  { value: 2, name: "Sell", text: "I will try and sell it to them", img: "/delegation/level-2.png" },
  { value: 3, name: "Consult", text: "I will consult and then decide", img: "/delegation/level-3.png" },
  { value: 4, name: "Agree", text: "We will agree together", img: "/delegation/level-4.png" },
  { value: 5, name: "Advise", text: "I will advise but they decide", img: "/delegation/level-5.png" },
  { value: 6, name: "Inquire", text: "I will inquire after they decide", img: "/delegation/level-6.png" },
  { value: 7, name: "Delegate", text: "I will fully delegate", img: "/delegation/level-7.png" },
];

/** Tolerance poker cards. value 0 = star, -1 = pass (left out of the average). */
export const TOLERANCE_LEVELS = [
  { value: 0, card: "★", name: "Inspiring", text: "That surprises me positively!" },
  { value: 1, card: "1", name: "Appropriate", text: "Yes, I can fully accept that." },
  { value: 2, card: "2", name: "Tolerable", text: "I can tolerate that well." },
  { value: 3, card: "3", name: "Questionable", text: "I question that for myself." },
  { value: 4, card: "4", name: "Disrespectful", text: "I have no understanding for that." },
  { value: 5, card: "5", name: "Borderline", text: "That reaches my limit." },
  { value: 6, card: "6", name: "Overstepping", text: "No! I can't tolerate that." },
  { value: -1, card: "X", name: "Pass", text: "I'd rather not comment on this." },
];

export const TOLERANCE_BEHAVIOURS = [
  "One of you shifts meetings more than once a week.",
  "One of you is late to meetings by default.",
  "One of you forgets to inform the others about major news.",
  "One of you takes a cost-relevant decision without letting you know. (Where would you set a threshold?)",
  "One of you changes their place of residence without discussing it.",
  "One of you decides to work fully remote.",
  "One of you never takes on a nasty task that nobody wants to do.",
];

/** Placeholder sentence starters for the honest sharing training (to be replaced). */
export const HONEST_SHARING_STARTERS = [
  "Right now I notice …",
  "What this does to me is …",
  "What I wish for is …",
];

export const SPEAK_MINUTES = 5;

export interface PlaybookQuestion {
  key: string;
  /** Use {name} for the co-founder the question is about */
  text: string;
  /** Asked once for every other co-founder (a question bundle) */
  aboutOthers?: boolean;
}

export const PLAYBOOK_QUESTIONS: Record<Chapter, PlaybookQuestion[]> = {
  mission: [
    { key: "mission_why", text: "Why do you take part here? What is your vision? What do you want to build? What do you want to achieve?" },
    { key: "mission_need", text: "Why do we need {name} in the team?", aboutOthers: true },
    { key: "mission_expect", text: "What do you expect from your co-founders?" },
    { key: "mission_ethics", text: "How do you think about working hours, weekend work, all-nighters and vacation (work ethics)?" },
    {
      key: "mission_pivot",
      text: "When do you think we should pivot? What would trigger a pivot? Would you be open to pivot completely? What would be your boundaries?",
    },
  ],
  collab: [
    { key: "collab_together", text: "What are important decisions we need to decide together? What would be good criteria?" },
    {
      key: "collab_alone",
      text: "What are decisions one should be able to take alone? What would be good criteria? Where would you like to be informed before? Where would you like a discussion before?",
    },
    { key: "collab_rhythm", text: "What kind of plan / work / sync rhythm would you propose?" },
    { key: "collab_conflict", text: "How should conflicts (disagreements, interdependent or surprising actions) be resolved?" },
    {
      key: "collab_upsets",
      text: "How should upsets (humiliation, slights or snubs, triggering of emotions and defensive behaviour) be resolved?",
    },
    { key: "collab_employees", text: "How do you see how we approach our employees? What should be open, what shall the team not know?" },
  ],
  truth: [
    { key: "truth_receive", text: "How do you want to receive personal feedback? How do you want to give feedback to the others?" },
    { key: "truth_negative", text: "How truthful shall potentially negative feedback be?" },
    { key: "truth_judgemental", text: "How judgemental are you when you give feedback?" },
    {
      key: "truth_about",
      text: "How judgemental do you think {name} is? Do you like how {name} gives feedback? Do you like giving {name} feedback?",
      aboutOthers: true,
    },
  ],
  decisions: [],
};

export const ANSWER_MINUTES = 10;
