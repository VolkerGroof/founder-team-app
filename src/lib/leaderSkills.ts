/** Team Leader Skills test: 9 skills (roles of a leader), 3 per game. Answers from -2 to +2. */

export type LeaderGame = "mission" | "collab" | "truth";

export const SKILL_GAMES: { key: LeaderGame; name: string }[] = [
  { key: "mission", name: "Mission Game" },
  { key: "collab", name: "Collab Game" },
  { key: "truth", name: "Truth Game" },
];

export const SKILL_ANSWERS = [
  { value: -2, label: "Not at all" },
  { value: -1, label: "No" },
  { value: 0, label: "Sometimes or partly" },
  { value: 1, label: "Yes" },
  { value: 2, label: "Totally yes" },
];

export const answerLabel = (v: number) => SKILL_ANSWERS.find((a) => a.value === v)?.label ?? "–";

export interface LeaderSkill {
  key: string;
  game: LeaderGame;
  number: string;
  name: string;
  /** Shown on the score card */
  explanation: string;
  /** The test question */
  question: string;
  reflections: string[];
}

export const LEADER_SKILLS: LeaderSkill[] = [
  {
    key: "ls_energizer",
    game: "mission",
    number: "1.1",
    name: "Energizer",
    explanation: "Are you able to motivate your team to the mission?",
    question: "Am I 100% energizing the team?",
    reflections: [
      "Am I radiating positive energy today?",
      "Have I let them know what they mean to the team today?",
      "Have I let them know what the team means to them today?",
      "Have I detected energy leakages today (financial pressure, emotional pressure, inertia, not being heard, discouragement, disbelief) from me, or allowed others to do that?",
      "Have I neither held back nor lived out my anger, but communicated it?",
      "Have I been standing behind the team when things went south, without losing the truth today?",
      "Have I sensed negative stress today and turned it into healthy stress?",
      "Have I fostered regard and appreciation today (with cheesiness)?",
      "Have I given a human touch of grace today, to take it easy?",
      "Have I given the team the possibility of a distanced stance?",
      "Have I reminded them of the baseline today, that we are human?",
      "Have I reminded them of our goal, our ambition, why we came here in the first place?",
      "Have I communicated disagreement in a way that is motivating and not manipulative?",
      "Have I expressed and felt belief in each of them this week?",
    ],
  },
  {
    key: "ls_unifier",
    game: "mission",
    number: "1.2",
    name: "Unifier",
    explanation: "Are you able to unify a team, no matter if they are winning or losing?",
    question: "Am I unifying this team behind one mission again and again?",
    reflections: [
      "Have I fostered sharedness in the team?",
      "Have I praised the team for wins and shown each one their contributions?",
      "Have I praised the learning and effort to reach a goal when failing to reach it?",
      "Have I established fairness today?",
      "Have I made the team recognise itself?",
      "Have I told the narrative of our team today: who we are, why we are here, how far we have come?",
      "Have I made them reflect on the value of being in this together?",
      "Have I held the hygiene in communication while processing differing points of view, agony and gossip?",
      "Have I voiced up for the absent and unheard (even when we don't want to follow them)?",
      "Have I made clear that the agreements count?",
      "Have I stuck to our agreements and disagreed in the agreed way?",
      "Have I expressed and felt belief in them as a team: we will make it, I believe in us as a team?",
      "Have I made the borders clear, asked people back or made them go openly?",
    ],
  },
  {
    key: "ls_significance",
    game: "mission",
    number: "1.3",
    name: "Significance and Meaning Sponsor",
    explanation: "Can you make everyone feel significant and understand what the team membership means to them? (Significance beats fear of exclusion.)",
    question: "I am able to make everyone feel significant and understand what the team means to everyone.",
    reflections: [
      "Have I shown each of them their significance to the team this week?",
      "If this was a bad day today, what have we learned?",
      "If this was a great day today, what have we learned?",
      "Did I really see each of them as humans today?",
      "Have I left somebody unheard this week?",
      "Have I honestly seen something special in everyone this week?",
      "Have I made them see what it means to them to be part of this?",
      "Have I made them see what they mean to the team, in public?",
    ],
  },
  {
    key: "ls_norm",
    game: "collab",
    number: "2.1",
    name: "Norm Holder",
    explanation: "Are you able to stick to the team agreements and help people to do so too?",
    question: "I am 100% sticking to our agreements and call team members out to do so too.",
    reflections: [
      "Have I protected our agreements today?",
      "Have I made the team protect our agreements today?",
      "Have I been an example in how to change agreements today?",
      "Have I shown borders of acceptance clearly today?",
      "Have I made them set clear borders of acceptance together?",
      "Have I helped to make agreements clearer today?",
    ],
  },
  {
    key: "ls_difference",
    game: "collab",
    number: "2.2",
    name: "Difference Holder",
    explanation: "Are you able to handle differing opinions, conflicts and high emotions of the team and yourself?",
    question: "I handle differing opinions, conflicts and high emotions of the team and my own with great confidence and calmness.",
    reflections: [
      "Have I allowed and fostered taking differing stances?",
      "Have I calmed down emotions that came up in the team, without discouraging opposition?",
      "Have I acknowledged opinions even though they are not mine?",
      "Have I helped the introverts to voice their ideas?",
    ],
  },
  {
    key: "ls_selfefficacy",
    game: "collab",
    number: "2.3",
    name: "Self-Efficacy Sponsor",
    explanation: "Are you able to foster self-efficacy in everyone? (Self-efficacy beats fear of humiliation.)",
    question: "I manage to bring everyone in the team into self-efficacy.",
    reflections: [
      "Have I helped them to manage without doing it myself?",
      "Have I protected the too agreeable from humiliation today?",
      "Have I called out the dominant to listen and the abdicating to speak up today?",
      "Have I helped my team to help themselves today?",
      "Have I empowered them to speak up by holding the frame of our agreements?",
      "Have I increased the feeling of competency of someone today?",
      "Have I role modeled taking responsibility today?",
      "Have I praised taking responsibility today?",
      "Have I praised taking and giving space today?",
    ],
  },
  {
    key: "ls_truth",
    game: "truth",
    number: "3.1",
    name: "Truth Holder",
    explanation: "Are you able to push for the truth in the team and about yourself, and then hold the consequences of truth?",
    question: "I push for the truth in the team and about myself, and then hold the consequences of truth.",
    reflections: [
      "Have I spoken my truth?",
      "Have I encouraged them to speak their truths?",
      "Have I made them find out the shared truth behind their individual truths?",
      "Have I made them go to the ground to find ground truth?",
      "Have I questioned the truth (my own, theirs, ours)?",
      "Have I enabled questioning the truth enough today?",
      "Have I made us see that we use the truth only for its own sake?",
      "Have I held uncertainty in the team and not jumped to conclusions?",
      "Have I used and fostered disagree and commit to keep us going?",
    ],
  },
  {
    key: "ls_growth",
    game: "truth",
    number: "3.2",
    name: "Growth Holder",
    explanation: "Are you able to hold the space for growth?",
    question: "I hold the space for growth in the team.",
    reflections: [
      "Have I held differences in the team today, so they had time to be generative together?",
      "Have I held up the challenge although it was hard for them?",
      "Have I made them challenge themselves today?",
      "Have I celebrated failure for massive learning today?",
      "Have I made them see likelihoods and probabilities and test them?",
      "Have I moderated instead of judged today?",
      "Have I let the spirit of the team solve the problem today?",
      "Have I brought back creativity when we were lost in the small things, by focusing on the mission?",
      "Have I made everyone reflect on their gains and learnings this week?",
    ],
  },
  {
    key: "ls_selflike",
    game: "truth",
    number: "3.3",
    name: "Self-Like Sponsor",
    explanation: "Are you able to make everyone like themselves in the team? (Self-like beats fear of rejection.)",
    question: "I make everyone like themselves in the team.",
    reflections: [
      "Have I shared with vulnerability?",
      "Have I not overshared to get closer?",
      "Have I acknowledged weirdness (perceived by me or others)?",
      "Have I acknowledged effort instead of judging outcomes?",
      "Have I helped to show vulnerability?",
      "Have I fostered a culture of openness toward problems, news, tensions and complaints today?",
      "Have I trained giving and taking feedback today?",
      "Have I helped repair relationships (clearance, apology, forgiving, switching sides)?",
      "Have I role modeled relationship repair today (clearance, apology, forgiving, switching sides)?",
      "Have I been able to build and restore trust today?",
    ],
  },
];

export const skillsOfGame = (g: LeaderGame) => LEADER_SKILLS.filter((s) => s.game === g);

/** Answers are stored as { ls_energizer: -2…2, … } */
export const skillsComplete = (answers: Record<string, number>) => LEADER_SKILLS.every((s) => typeof answers[s.key] === "number");
