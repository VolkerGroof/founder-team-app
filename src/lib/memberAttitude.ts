import type { AttitudeDef } from "./attitude";

/** Team Member Attitude test: 9 situations, 5 answers each. Every answer belongs to one of 5 levels. */
export const MEMBER_ATTITUDE: AttitudeDef = {
  key: "member_attitude",
  name: "Team Member Attitude",
  route: "member",
  parent: "Team Member Test",
  source: "team_play",
  intro:
    "Every team member works from an inner attitude. There are five levels, from wanting to leave up to a place where everyone wins.",
  levels: [
    { level: 1, name: "I would leave if I could.", quote: "Life in general sucks." },
    { level: 2, name: "I would leave for something better.", quote: "My life here sucks." },
    { level: 3, name: "I can win here.", quote: "I am great, the others are not." },
    { level: 4, name: "We can win here.", quote: "We are great, the others are not." },
    { level: 5, name: "Everyone wins here.", quote: "Life is great." },
  ],
  questions: [
    {
      key: "ma_1",
      text: "When I think about the purpose of my work, I feel…",
      answers: [
        { text: "Achievement is my focus.", level: 3 },
        { text: "The team’s goal inspires me.", level: 4 },
        { text: "I feel this work is part of my calling.", level: 5 },
        { text: "I’m here to earn, not to care.", level: 2 },
        { text: "Work has no meaning to me.", level: 1 },
      ],
    },
    {
      key: "ma_2",
      text: "Why do I continue doing what I do every day?",
      answers: [
        { text: "We’re building something meaningful together.", level: 4 },
        { text: "It’s just something I do to get paid.", level: 2 },
        { text: "I like being the top performer.", level: 3 },
        { text: "I just show up and leave.", level: 1 },
        { text: "My work reflects my deeper values.", level: 5 },
      ],
    },
    {
      key: "ma_3",
      text: "When I talk about my job to someone new, I mostly say…",
      answers: [
        { text: "I avoid talking about my work.", level: 2 },
        { text: "I explain how we’re changing something important.", level: 5 },
        { text: "I mostly share frustrations.", level: 1 },
        { text: "I highlight my personal wins.", level: 3 },
        { text: "I talk about our collaborative success.", level: 4 },
      ],
    },
    {
      key: "ma_4",
      text: "When I work with others on something important, I usually…",
      answers: [
        { text: "I lift others up toward purpose.", level: 5 },
        { text: "I’ll do my bit and nothing more.", level: 2 },
        { text: "I try to avoid being involved.", level: 1 },
        { text: "I try to help us coordinate well as a team.", level: 4 },
        { text: "I lead or dominate to win first.", level: 3 },
      ],
    },
    {
      key: "ma_5",
      text: "When someone asks for help on the team, I usually…",
      answers: [
        { text: "Helping others is not my thing.", level: 1 },
        { text: "I help if it boosts my visibility.", level: 3 },
        { text: "I help reluctantly.", level: 2 },
        { text: "I build bridges and grow others through collaboration.", level: 5 },
        { text: "We work better when we support each other.", level: 4 },
      ],
    },
    {
      key: "ma_6",
      text: "When assigned to a team, my first thought is…",
      answers: [
        { text: "Teaming up is how we create real impact.", level: 5 },
        { text: "I enjoy productive teamwork.", level: 4 },
        { text: "I stay detached in teams.", level: 1 },
        { text: "Group work slows me down.", level: 2 },
        { text: "I step up to show my value.", level: 3 },
      ],
    },
    {
      key: "ma_7",
      text: "When something difficult or uncomfortable needs to be said, I…",
      answers: [
        { text: "Honest feedback helps us grow.", level: 4 },
        { text: "The hard truth is how we evolve.", level: 5 },
        { text: "I’d rather not say anything risky.", level: 2 },
        { text: "I hold it in and maybe vent later.", level: 1 },
        { text: "I speak up if it benefits me.", level: 3 },
      ],
    },
    {
      key: "ma_8",
      text: "If a teammate is doing something wrong, I tend to…",
      answers: [
        { text: "I complain privately.", level: 1 },
        { text: "If it benefits me, I say something.", level: 3 },
        { text: "Truth shared openly is a gift to our culture.", level: 5 },
        { text: "Not my issue, I stay silent.", level: 2 },
        { text: "I respectfully address issues to help us improve.", level: 4 },
      ],
    },
    {
      key: "ma_9",
      text: "When I see a problem that others ignore, I…",
      answers: [
        { text: "I raise the issue to build something better.", level: 4 },
        { text: "I wait it out and hope someone else reacts.", level: 2 },
        { text: "Truth-telling makes hidden things visible, and change possible.", level: 5 },
        { text: "Problems aren't worth the trouble.", level: 1 },
        { text: "I act if it makes me look good.", level: 3 },
      ],
    },
  ],
  reflections: [
    { min: 1, max: 1.8, question: "Did my life suck totally here today?", goal: "" },
    { min: 1, max: 1.8, question: "What made my life suck here today?", goal: "" },
    { min: 1, max: 1.8, question: "What good thing happened here today?", goal: "" },
    { min: 1, max: 1.8, question: "Am I consciously or subconsciously siloing myself?", goal: "" },
    { min: 1, max: 1.8, question: "How do others survive here?", goal: "" },
    { min: 1, max: 1.8, question: "What was my biggest hurdle to win here today?", goal: "" },
    { min: 1, max: 1.8, question: "Have I won something here today?", goal: "" },

    { min: 1.8, max: 2.8, question: "Am I too agreeable here?", goal: "" },
    { min: 1.8, max: 2.8, question: "Do I get closer to what I want here?", goal: "" },
    { min: 1.8, max: 2.8, question: "Do I get closer to my dreams here?", goal: "" },
    { min: 1.8, max: 2.8, question: "Which task today energized me the most?", goal: "" },
    { min: 1.8, max: 2.8, question: "Which task a) gave me energy, b) was giving and taking energy, c) only took energy?", goal: "" },
    { min: 1.8, max: 2.8, question: "Have I been fighting for my personal goals today?", goal: "" },

    { min: 2.8, max: 3.8, question: "What have I won today?", goal: "" },
    { min: 2.8, max: 3.8, question: "Am I really winning or am I making this up for me?", goal: "" },
    { min: 2.8, max: 3.8, question: "Which task a) gave me energy, b) was giving and taking energy, c) only took energy?", goal: "" },
    { min: 2.8, max: 3.8, question: "What have the others contributed to my success?", goal: "" },
    { min: 2.8, max: 3.8, question: "Have I helped them to help me today?", goal: "" },
    { min: 2.8, max: 3.8, question: "What have the others contributed to our success today?", goal: "" },

    { min: 3.8, max: 4.8, question: "Am I really winning or am I just giving up my own dreams for the sake of the team?", goal: "" },
    { min: 3.8, max: 4.8, question: "Have I felt on a real mission today?", goal: "" },
    { min: 3.8, max: 4.8, question: "Have I been energized today for something bigger?", goal: "" },

    { min: 4.8, max: 5, question: "Have I supported a competitor today for the higher good?", goal: "" },
    { min: 4.8, max: 5, question: "Am I really on a mission or just pretending for my own sake?", goal: "" },
    { min: 4.8, max: 5, question: "Have I understood that not all team members are on a mission here like me?", goal: "" },
    { min: 4.8, max: 5, question: "How do others react to my purpose-driven work, and did I react positively to that?", goal: "" },
  ],
};
