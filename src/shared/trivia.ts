/**
 * The host's question list. The host plans it on the host page (saved in their browser and loaded into
 * each room); every trivia game draws its questions from it through `GameSetup.questions`, never from
 * a list of its own. Only the host's view carries the list, so phones never see answers early.
 */

export interface Question {
  id: string;
  text: string;
  /** 2–4 answers, shown in this order. */
  answers: string[];
  /** Index of the right answer. */
  correct: number;
}

export const MAX_QUESTIONS = 300;
export const QUESTION_MAX = 160;
export const ANSWER_MAX = 60;
export const MIN_ANSWERS = 2;
export const MAX_ANSWERS = 4;

/** Checks a list sent by a host page. Returns the clean list, or an error to show. */
export function cleanQuestions(x: unknown): Question[] | string {
  if (!Array.isArray(x)) return 'Not a question list';
  if (x.length > MAX_QUESTIONS) return `Max ${MAX_QUESTIONS} questions`;
  const out: Question[] = [];
  const ids = new Set<string>();
  for (const q of x as Record<string, unknown>[]) {
    if (!q || typeof q !== 'object') return 'Not a question';
    const id = String(q.id ?? '').slice(0, 40);
    const text = String(q.text ?? '').trim();
    const answers = Array.isArray(q.answers) ? q.answers.map((a) => String(a ?? '').trim()) : [];
    const correct = q.correct;
    if (!id || ids.has(id)) return 'Duplicate question';
    if (!text || text.length > QUESTION_MAX) return `Questions need 1–${QUESTION_MAX} characters`;
    if (answers.length < MIN_ANSWERS || answers.length > MAX_ANSWERS) return `${MIN_ANSWERS}–${MAX_ANSWERS} answers each`;
    if (answers.some((a) => !a || a.length > ANSWER_MAX)) return `Answers need 1–${ANSWER_MAX} characters`;
    if (!Number.isInteger(correct) || (correct as number) < 0 || (correct as number) >= answers.length) return 'Pick the right answer';
    ids.add(id);
    out.push({ id, text, answers, correct: correct as number });
  }
  return out;
}

const q = (id: string, text: string, answers: string[], correct = 0): Question => ({ id, text, answers, correct });

/** What a room starts with until its host loads their own list. */
export const STARTER_QUESTIONS: Question[] = [
  q('s1', 'Which Tube line is yellow on the map?', ['Circle', 'District', 'Jubilee', 'Central']),
  q('s2', 'Which is the oldest Tube line?', ['Metropolitan', 'Central', 'Northern', 'Victoria']),
  q('s3', 'Which line only runs between Waterloo and Bank?', ['Waterloo & City', 'Jubilee', 'Northern', 'Bakerloo']),
  q('s4', 'What colour is the Central line?', ['Red', 'Green', 'Blue', 'Brown']),
  q('s5', 'Who lived at 221B Baker Street?', ['Sherlock Holmes', 'Hercule Poirot', 'Miss Marple', 'Inspector Morse']),
  q('s6', 'Which Tube line serves Heathrow?', ['Piccadilly', 'District', 'Victoria', 'Bakerloo']),
  q('s7', '"Mind the …"', ['Gap', 'Doors', 'Step', 'Train']),
  q('s8', 'Which river runs through London?', ['Thames', 'Severn', 'Avon', 'Mersey']),
  q('s9', 'When did the first Tube line open?', ['1863', '1901', '1920', '1851']),
  q('s10', 'Which line is light blue on the map?', ['Victoria', 'Piccadilly', 'Jubilee', 'Northern']),
  q('s11', 'How many Tube lines are there?', ['11', '9', '13', '7']),
  q('s12', 'Big Ben is the name of the…', ['Bell', 'Tower', 'Clock face', 'Palace']),
  // Christmas
  q('x1', 'Which reindeer has a red nose?', ['Dasher', 'Rudolph', 'Comet', 'Blitzen'], 1),
  q('x2', 'In which country did Christmas trees become popular?', ['Germany', 'Spain', 'Egypt', 'Japan'], 0),
  q('x3', 'What do you hang by the fireplace for gifts?', ['Mittens', 'Hats', 'Stockings', 'Scarves'], 2),
  q('x4', 'Who stole Christmas in the Dr. Seuss story?', ['The Grinch', 'Scrooge', 'The Lorax', 'Jack Frost'], 0),
  q('x5', 'How many gifts arrive in all in "The Twelve Days of Christmas"?', ['78', '144', '364', '12'], 2),
  q('x6', 'Which plant is a classic Christmas kiss-under?', ['Ivy', 'Holly', 'Mistletoe', 'Poinsettia'], 2),
  q('x7', 'What is the name of Scrooge\'s late business partner?', ['Marley', 'Cratchit', 'Fezziwig', 'Fagin'], 0),
  q('x8', 'Which film features Kevin McCallister home alone?', ['Elf', 'Home Alone', 'Jingle All the Way', 'The Santa Clause'], 1),
  q('x9', 'What is traditionally found inside a Christmas cracker?', ['A paper crown', 'A coin', 'A candle', 'A key'], 0),
  q('x10', 'Which month is Christmas Day in?', ['November', 'January', 'December', 'October'], 2),
  q('x11', 'What colour are the berries on holly?', ['Blue', 'Red', 'White', 'Black'], 1),
  q('x12', 'Who wrote "A Christmas Carol"?', ['Jane Austen', 'Charles Dickens', 'Mark Twain', 'Roald Dahl'], 1),
  q('x13', 'What sweet is shaped like a shepherd\'s crook?', ['Gumdrop', 'Toffee', 'Candy cane', 'Lollipop'], 2),
  q('x14', 'Which song begins "I\'m dreaming of a white..."?', ['Winter', 'Christmas', 'Snow', 'Night'], 1),
  q('x15', 'In "The Nutcracker", who does the Nutcracker battle?', ['Mouse King', 'Snow Queen', 'Sugar Plum Fairy', 'Toy Soldier'], 0),
  q('x16', 'Which of these is NOT one of Santa\'s original eight reindeer?', ['Vixen', 'Cupid', 'Donner', 'Rudolph'], 3),
  q('x17', 'What is the Christmas Eve feast called in Italy?', ['Noche Buena', 'Feast of the Seven Fishes', 'Réveillon', 'Julbord'], 1),
  q('x18', 'Which Wizarding school hosts the Yule Ball?', ['Beauxbatons', 'Durmstrang', 'Hogwarts', 'Ilvermorny'], 2),
  q('x19', 'What is eggnog mostly made from?', ['Cream and eggs', 'Apple juice', 'Tomato', 'Oat flakes'], 0),
  q('x20', 'Where does Santa live, according to tradition?', ['South Pole', 'North Pole', 'Iceland', 'Alaska City'], 1),
  q('x21', 'What is the Christmas flower with red leaves called?', ['Tulip', 'Poinsettia', 'Daisy', 'Lily'], 1),
  q('x22', 'Which Christmas carol mentions a "Good King"?', ['Wenceslas', 'Arthur', 'Henry', 'Alfred'], 0),
  q('x23', 'What does Frosty the Snowman wear on his head?', ['A cap', 'A crown', 'A silk hat', 'A beanie'], 2),
  q('x24', 'On what date is Christmas Day?', ['24 December', '25 December', '26 December', '31 December'], 1),
  q('x25', 'Which day after Christmas is Boxing Day?', ['26 December', '27 December', '24 December', '1 January'], 0),
  q('x26', 'Which country sends London a giant Christmas tree every year?', ['Norway', 'Sweden', 'Finland', 'Denmark'], 0),
  q('x27', 'What is the name of the Grinch\'s dog?', ['Max', 'Buddy', 'Rex', 'Cindy'], 0),
  q('x28', 'What is the main ingredient in a gingerbread man besides flour?', ['Ginger', 'Mint', 'Chocolate', 'Vanilla'], 0),
  q('x29', 'In "Elf", what is Buddy\'s favourite food group?', ['Candy', 'Fish', 'Salad', 'Cheese'], 0),
  q('x30', 'How many sides does a snowflake\'s classic crystal have?', ['4', '6', '8', '10'], 1),
];
