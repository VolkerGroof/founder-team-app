import type { AttitudeDef, AttitudeQuestion, AttitudeReflection } from "./attitude";

/** Leader Attitude test: 10 situations, 5 answers each. Every answer belongs to one of 5 levels. */

export const LEADER_LEVELS = [
  { level: 1, name: "Fearing Leader", quote: "It is good when they fear me." },
  { level: 2, name: "Controlling Leader", quote: "I have to be in control." },
  { level: 3, name: "Ego-Performance Leader", quote: "They work for my success." },
  { level: 4, name: "Tribal Leader", quote: "I work for their success." },
  { level: 5, name: "Transformative Leader", quote: "We all work for a great mission." },
];


export const ATTITUDE_QUESTIONS: AttitudeQuestion[] = [
  {
    key: "la_1",
    text: "In the past month, I have…",
    answers: [
      { text: "…focused on my own success rather than the team's", level: 3 },
      { text: "…shared a personal story to connect to purpose", level: 5 },
      { text: "…asked for feedback from someone junior to me", level: 4 },
      { text: "…delegated a high-trust task to someone without checking in first", level: 2 },
      { text: "…raised my voice in frustration", level: 1 },
    ],
  },
  {
    key: "la_2",
    text: "When something goes wrong in my team, I usually…",
    answers: [
      { text: "…take full control immediately", level: 2 },
      { text: "…invite the team to reflect", level: 4 },
      { text: "…make sure I didn’t look bad", level: 3 },
      { text: "…aligned the mistake with deeper purpose", level: 5 },
      { text: "…blamed someone directly", level: 1 },
    ],
  },
  {
    key: "la_3",
    text: "When under pressure, I tend to…",
    answers: [
      { text: "…focus on meaning despite mess", level: 5 },
      { text: "…shut down emotionally", level: 1 },
      { text: "…tighten my grip on decisions", level: 2 },
      { text: "…share the challenge with others", level: 4 },
      { text: "…push forward solo", level: 3 },
    ],
  },
  {
    key: "la_4",
    text: "When a teammate underperforms, I typically…",
    answers: [
      { text: "…criticize them openly", level: 1 },
      { text: "…explore their deeper blockers", level: 5 },
      { text: "…micromanage their next steps", level: 2 },
      { text: "…take the task myself", level: 3 },
      { text: "…coach for growth", level: 4 },
    ],
  },
  {
    key: "la_5",
    text: "When giving direction, I usually…",
    answers: [
      { text: "…co-design the plan with the team", level: 4 },
      { text: "…focus on outcome, not process", level: 3 },
      { text: "…issue strict orders", level: 1 },
      { text: "…lay out the steps and monitored execution", level: 2 },
      { text: "…frame direction in shared values", level: 5 },
    ],
  },
  {
    key: "la_6",
    text: "During team meetings, I often…",
    answers: [
      { text: "…ask deep, reflective questions", level: 5 },
      { text: "…amplify quieter voices", level: 4 },
      { text: "…speak most and end the discussion", level: 2 },
      { text: "…dominate the conversation", level: 1 },
      { text: "…use the time to shine", level: 3 },
    ],
  },
  {
    key: "la_7",
    text: "When someone disagrees with me, I usually…",
    answers: [
      { text: "…thank them for the clarity", level: 5 },
      { text: "…debate to win", level: 3 },
      { text: "…correct them quickly", level: 2 },
      { text: "…see disagreement as threat", level: 1 },
      { text: "…ask them to share more", level: 4 },
    ],
  },
  {
    key: "la_8",
    text: "The culture of my team is shaped by…",
    answers: [
      { text: "I shaped it with my energy", level: 3 },
      { text: "I imposed my dominance", level: 1 },
      { text: "I set rigid structure", level: 2 },
      { text: "I guided it by shared mission", level: 5 },
      { text: "I nurtured shared norms", level: 4 },
    ],
  },
  {
    key: "la_9",
    text: "When someone on my team shines, I tend to…",
    answers: [
      { text: "…celebrate them if it helped me", level: 3 },
      { text: "…remind them who’s boss", level: 2 },
      { text: "…boost their growth publicly", level: 4 },
      { text: "…feel threatened", level: 1 },
      { text: "…offer support to go further", level: 5 },
    ],
  },
  {
    key: "la_10",
    text: "When thinking about my role as a leader, I most often…",
    answers: [
      { text: "…feel called to shape legacy", level: 5 },
      { text: "…feel responsible for others’ success", level: 4 },
      { text: "…feel proud of being in the spotlight", level: 3 },
      { text: "…feel like leadership is survival", level: 1 },
      { text: "…feel my role is control", level: 2 },
    ],
  },
];

const OBSERVE = "Just observe. Your actions will change on their own through acceptance.";
const REAL_CALM = "Find out if this stage is real for you. Don't get mad at you, just observe.";

/** Reflection items by score band: min ≤ score < max (the last band includes 5). */
export const ATTITUDE_REFLECTIONS: AttitudeReflection[] = [
  { min: 1, max: 1.8, question: "Have I been scaring today?", goal: "Find out if this stage is real for you. Try to integrate the stage for the good of your team, that is to protect the team agreements." },
  { min: 1, max: 1.8, question: "Have I been angry at someone today (hidden or openly)?", goal: 'Find out if this stage is real for you. Try not to outlive the anger, if you have to just say "I feel anger."' },
  { min: 1, max: 1.8, question: "Have I sensed fear in one of my team members?", goal: "Find out if this stage is real for you. Look how eventually you caused it." },
  { min: 1, max: 1.8, question: "Have I had emotional triggers? What was triggering?", goal: "Find out if this stage is real for you. Try to go away and breathe when triggered." },
  { min: 1, max: 1.8, question: "Have I used emotional or financial pressure in order to get what I want from my team?", goal: "Find out if this stage is real for you. Look at what you are doing without shame or anger about yourself. Just observe your system." },
  { min: 1, max: 1.8, question: "Have I listened well to everyone today?", goal: OBSERVE },
  { min: 1, max: 1.8, question: "Have I protected the team today?", goal: OBSERVE },
  { min: 1, max: 1.8, question: "Have I been able to switch threatening into empathy?", goal: OBSERVE },
  { min: 1, max: 1.8, question: "Have I been able to switch threatening into curiosity?", goal: OBSERVE },

  { min: 1.8, max: 2.8, question: "Have I micromanaged somebody today?", goal: REAL_CALM },
  { min: 1.8, max: 2.8, question: "Have I given judgemental feedback today?", goal: REAL_CALM },
  { min: 1.8, max: 2.8, question: "Did I need to take control today? Describe the situation in a few words.", goal: REAL_CALM },
  { min: 1.8, max: 2.8, question: "Have I protected the team today?", goal: OBSERVE },
  { min: 1.8, max: 2.8, question: "Do they trust me?", goal: OBSERVE },
  { min: 1.8, max: 2.8, question: "Have I trusted them today?", goal: OBSERVE },
  { min: 1.8, max: 2.8, question: "Have I witnessed self-controlling without my interfering in the team today?", goal: OBSERVE },

  { min: 2.8, max: 3.8, question: "Have I had moments of taking things in my hand, where I should have supported them to grow?", goal: REAL_CALM },
  { min: 2.8, max: 3.8, question: "Have I presented team goals as my own today?", goal: REAL_CALM },
  { min: 2.8, max: 3.8, question: "Have I presented mistakes as my team's and not as mine?", goal: REAL_CALM },
  { min: 2.8, max: 3.8, question: "Have I been able to bring each team member into their energy?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Have I made them work together today?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Have I made them work better together today?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Have I increased their trust in me today?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Have I celebrated their gains and wins as team today?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Have I made them learn together as a team today?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Do I manage my people on a one-on-one basis today, or try to lead them as a team?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Have I challenged the team today, so that they had to work together?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Have you worked today to fulfill a childhood dream?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Have you made something for your legacy today?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Have you empowered others today?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "What are the costs of working alone today?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Have I created safety today by making everyone feel needed and significant for the team?", goal: OBSERVE },
  { min: 2.8, max: 3.8, question: "Have I protected my team as a group?", goal: OBSERVE },

  { min: 3.8, max: 4.8, question: "Have I supported them as a team today?", goal: OBSERVE },
  { min: 3.8, max: 4.8, question: "Have I helped them to figure things out for themselves?", goal: OBSERVE },
  { min: 3.8, max: 4.8, question: "Have I followed a higher mission and brought this vision into the team?", goal: OBSERVE },

  { min: 4.8, max: 5, question: "Have I held differences in the team today?", goal: OBSERVE },
  { min: 4.8, max: 5, question: "Have I held and facilitated conflict or challenging situations today?", goal: OBSERVE },
  { min: 4.8, max: 5, question: "Have I energized the team with our mission today?", goal: OBSERVE },
];

export const LEADER_ATTITUDE: AttitudeDef = {
  key: "leader_attitude",
  name: "Leader Attitude",
  route: "leader",
  parent: "Team Leader Test",
  source: "leader_play",
  intro:
    "Every leader acts from an inner attitude. There are five levels, from fear and control up to leading for a shared mission.",
  levels: LEADER_LEVELS,
  questions: ATTITUDE_QUESTIONS,
  reflections: ATTITUDE_REFLECTIONS,
};
