/** The Hoglets Express: relay-style trivia race. One driver per team answers each question; right answers move the sleigh. */

export const TRACK_LENGTH = 15;
/** Passing or landing on these gives the team a modifier. */
export const MYSTERY_SPACES = [4, 8, 12];
/** Once any sleigh reaches this space, every question is a double-stakes lightning round. */
export const HYPER_FROM = 12;
export const QUESTION_MS = 10_000;
export const REVEAL_MS = 2_500;
export const MAX_QUESTIONS = 12;
export const SCRAMBLE_MS = 3_000;
export const ICE_SLIDE = 3;

export type ModId = 'rudolph' | 'nitro' | 'dobby' | 'ice' | 'brick';

export const MODS: Record<ModId, { name: string; icon: string; blurb: string; /** Needs a rival to aim at. */ aimed: boolean }> = {
  rudolph: { name: 'Overclocked Rudolph', icon: '🦌', blurb: '2× next right answer; wrong slides you back 2', aimed: false },
  nitro: { name: 'Candy-Cane Nitro', icon: '🍬', blurb: 'Jump forward 2 now', aimed: false },
  dobby: { name: "Dobby's Bad Advice", icon: '🧦', blurb: 'Knock a rival back 2', aimed: true },
  ice: { name: 'Infinite Loop Ice', icon: '🧊', blurb: 'Next rival to pass slides back 3', aimed: false },
  brick: { name: 'Hallucinated Brick Wall', icon: '🧱', blurb: "Scramble a rival's answers for 3s", aimed: true },
};
export const MOD_IDS = Object.keys(MODS) as ModId[];

export interface TrainTeam {
  teamId: string;
  pos: number;
  /** Player answering this question, or null if the team has nobody. */
  driver: string | null;
  answered: boolean;
  held: ModId | null;
  /** Rudolph is armed for the next answer. */
  boosted: boolean;
  /** Answers are glitched until this time. */
  scrambledUntil: number;
  /** Reveal only: how far the sleigh moved this question, and whether the answer was right. */
  gain: number | null;
  correct: boolean | null;
  finished: boolean;
}

export interface IcePatch {
  at: number;
  by: string;
}

/** What every screen sees. */
export interface TrainState {
  phase: 'question' | 'reveal';
  /** 1-based question number. */
  q: number;
  total: number;
  text: string;
  options: string[];
  /** Correct option, revealed only after the question closes. */
  answer: number | null;
  /** When this phase ends. */
  deadline: number;
  hyper: boolean;
  teams: TrainTeam[];
  patches: IcePatch[];
  /** Latest happening, one short line. */
  news: string;
}

/** What one phone sees on top of that. */
export interface TrainMine {
  driver: boolean;
  choice: number | null;
}

/** What a phone sends: pick an option, or play the held modifier (aimed ones name a team). */
export type TrainInput = { answer: number } | { use: true; target?: string };

export interface Trivia {
  q: string;
  options: [string, string, string, string];
  /** Index of the right option in `options`. */
  a: number;
}

export const TRIVIA: Trivia[] = [
  { q: 'Which reindeer has a red nose?', options: ['Dasher', 'Rudolph', 'Comet', 'Blitzen'], a: 1 },
  { q: 'In which country did Christmas trees become popular?', options: ['Germany', 'Spain', 'Egypt', 'Japan'], a: 0 },
  { q: 'What do you hang by the fireplace for gifts?', options: ['Mittens', 'Hats', 'Stockings', 'Scarves'], a: 2 },
  { q: 'Who stole Christmas in the Dr. Seuss story?', options: ['The Grinch', 'Scrooge', 'The Lorax', 'Jack Frost'], a: 0 },
  { q: 'How many gifts arrive in all in "The Twelve Days of Christmas"?', options: ['78', '144', '364', '12'], a: 2 },
  { q: 'Which plant is a classic Christmas kiss-under?', options: ['Ivy', 'Holly', 'Mistletoe', 'Poinsettia'], a: 2 },
  { q: 'What is the name of Scrooge\'s late business partner?', options: ['Marley', 'Cratchit', 'Fezziwig', 'Fagin'], a: 0 },
  { q: 'Which film features Kevin McCallister home alone?', options: ['Elf', 'Home Alone', 'Jingle All the Way', 'The Santa Clause'], a: 1 },
  { q: 'What is traditionally found inside a Christmas cracker?', options: ['A paper crown', 'A coin', 'A candle', 'A key'], a: 0 },
  { q: 'Which month is Christmas Day in?', options: ['November', 'January', 'December', 'October'], a: 2 },
  { q: 'What colour are the berries on holly?', options: ['Blue', 'Red', 'White', 'Black'], a: 1 },
  { q: 'Who wrote "A Christmas Carol"?', options: ['Jane Austen', 'Charles Dickens', 'Mark Twain', 'Roald Dahl'], a: 1 },
  { q: 'What sweet is shaped like a shepherd\'s crook?', options: ['Gumdrop', 'Toffee', 'Candy cane', 'Lollipop'], a: 2 },
  { q: 'Which song begins "I\'m dreaming of a white..."?', options: ['Winter', 'Christmas', 'Snow', 'Night'], a: 1 },
  { q: 'In "The Nutcracker", who does the Nutcracker battle?', options: ['Mouse King', 'Snow Queen', 'Sugar Plum Fairy', 'Toy Soldier'], a: 0 },
  { q: 'Which of these is NOT one of Santa\'s original eight reindeer?', options: ['Vixen', 'Cupid', 'Donner', 'Rudolph'], a: 3 },
  { q: 'What is the Christmas Eve feast called in Italy?', options: ['Noche Buena', 'Feast of the Seven Fishes', 'Réveillon', 'Julbord'], a: 1 },
  { q: 'Which Wizarding school hosts the Yule Ball?', options: ['Beauxbatons', 'Durmstrang', 'Hogwarts', 'Ilvermorny'], a: 2 },
  { q: 'What is eggnog mostly made from?', options: ['Cream and eggs', 'Apple juice', 'Tomato', 'Oat flakes'], a: 0 },
  { q: 'Where does Santa live, according to tradition?', options: ['South Pole', 'North Pole', 'Iceland', 'Alaska City'], a: 1 },
  { q: 'What is the Christmas flower with red leaves called?', options: ['Tulip', 'Poinsettia', 'Daisy', 'Lily'], a: 1 },
  { q: 'Which Christmas carol mentions a "Good King"?', options: ['Wenceslas', 'Arthur', 'Henry', 'Alfred'], a: 0 },
  { q: 'What does Frosty the Snowman wear on his head?', options: ['A cap', 'A crown', 'A silk hat', 'A beanie'], a: 2 },
  { q: 'On what date is Christmas Day?', options: ['24 December', '25 December', '26 December', '31 December'], a: 1 },
  { q: 'Which day after Christmas is Boxing Day?', options: ['26 December', '27 December', '24 December', '1 January'], a: 0 },
  { q: 'Which country gave the US the Statue of Liberty… and sends a giant tree to London every year?', options: ['Norway', 'Sweden', 'Finland', 'Denmark'], a: 0 },
  { q: 'What is the name of the Grinch\'s dog?', options: ['Max', 'Buddy', 'Rex', 'Cindy'], a: 0 },
  { q: 'What is the main ingredient in a gingerbread man besides flour?', options: ['Ginger', 'Mint', 'Chocolate', 'Vanilla'], a: 0 },
  { q: 'In "Elf", what is Buddy\'s favourite food group?', options: ['Candy', 'Fish', 'Salad', 'Cheese'], a: 0 },
  { q: 'How many sides does a snowflake\'s classic crystal have?', options: ['4', '6', '8', '10'], a: 1 },
];
