/** Team Member Behavior test: 4 questions answered from -2 to +2, scored for three games.
 *  My Mission Game = average of question 1 and 2, My Collab Game = question 3, My Truth Game = question 4. */

export type BehaviorGame = "mission" | "collab" | "truth";

export const BEHAVIOR_QUESTIONS: { key: string; game: BehaviorGame; question: string }[] = [
  { key: "mb_energized", game: "mission", question: "Am I 100% energized here?" },
  { key: "mb_member", game: "mission", question: "Am I a 100% member of this team?" },
  {
    key: "mb_competent",
    game: "collab",
    question: "Do I feel competent in the team, and do I have and take all the decision power I need to get my results?",
  },
  {
    key: "mb_feedback",
    game: "truth",
    question: "Do I openly give feedback and say what I want to without fear or holding back, and do I openly and gratefully receive feedback?",
  },
];

export const BEHAVIOR_GAMES: {
  key: BehaviorGame;
  name: string;
  explanation: string;
  reflections: { title: string; question: string }[];
}[] = [
  {
    key: "mission",
    name: "My Mission Game",
    explanation: "How energized you are here, and how fully you are a member of this team.",
    reflections: [
      { title: "Clear your mission.", question: "What was my why today?" },
      { title: "Connect your mission with the team mission.", question: "What have I contributed to both today?" },
      { title: "Check your task related energy levels.", question: "What gave me energy today?" },
      { title: "Check your task related energy levels.", question: "What took energy from me today?" },
      { title: "Observe their contribution.", question: "Who helped us as a team today?" },
      { title: "Observe your significance to the team.", question: "What have I contributed to the team today?" },
      { title: "Find out what drives you.", question: "What do I really want here?" },
      { title: "Find out your passion.", question: "What have I been passionate about today?" },
    ],
  },
  {
    key: "collab",
    name: "My Collab Game",
    explanation: "How competent you feel in the team, and whether you have and take the decision power you need for your results.",
    reflections: [
      { title: "Get what you want respectfully.", question: "How did I get what I want today?" },
      { title: "Take responsibility to get what you want.", question: "Have I taken responsibility, blamed others, or found excuses?" },
      { title: "Be affirmative enough.", question: "Have I held back or agreed too early without making my point?" },
      { title: "Follow if it makes sense for the team.", question: "Have I been overly dominating today?" },
      { title: "Attain self-efficacy.", question: "Have I felt self-determined today?" },
      { title: "Take your space.", question: "Have I had enough space today?" },
      { title: "Take your space.", question: "Have I taken my space even if I had to speak up for myself today?" },
      { title: "Give space.", question: "Have I given enough space to the others?" },
      { title: "Solve conflicts by actively going through them.", question: "Have I helped to solve conflicts?" },
      { title: "Get aware of your competency.", question: "Have I shown competency today?" },
      { title: "Get aware of your competency.", question: "Has my competency been mirrored to me today?" },
    ],
  },
  {
    key: "truth",
    name: "My Truth Game",
    explanation: "How openly you give feedback and say what you want to, and how openly and gratefully you receive feedback.",
    reflections: [
      { title: "Apply honesty.", question: "Have I been honest today?" },
      { title: "Stay loyal to yourself.", question: "Have I not held back my honest opinion today?" },
      { title: "Stay respectful and connected.", question: "Have I been giving feedback respectfully today?" },
      { title: "Show vulnerability.", question: "Have I shown vulnerability today?" },
      { title: "Protect yourself but not overly.", question: "Have I been sufficiently, too little, or too much protective today?" },
      { title: "Admit mistakes.", question: "Have I been able to admit mistakes and failure today?" },
      { title: "Learn from failure.", question: "Have I been able to see learning while failing today?" },
      { title: "Acknowledge effort instead of judging.", question: "Have I acknowledged effort of others instead of judging failure today?" },
      {
        title: "Help team mates show themselves.",
        question: "Have I been honest with my feedback without wanting to protect the other from bad feelings today?",
      },
    ],
  },
];

/** Score per game, from -2 to +2 (null when not answered) */
export function behaviorScores(answers: Record<string, number>): Record<BehaviorGame, number | null> {
  const avg = (g: BehaviorGame) => {
    const v = BEHAVIOR_QUESTIONS.filter((q) => q.game === g)
      .map((q) => answers[q.key])
      .filter((x): x is number => typeof x === "number");
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  return { mission: avg("mission"), collab: avg("collab"), truth: avg("truth") };
}
