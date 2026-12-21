// HSK 3.0 exam facts — the ONLY place an exam number may come from.
//
// Every value here was read in a real browser on CTI's own site (www.chinesetest.cn) on 21 Dec 2026, and carries the address it
// was read at. The research note _handoffs/factory/AlmiChinese/RESEARCH_HSK3_2026-12-21.md records the same facts and what was
// corrected. A number CTI does not state (pass marks for HSK 5 and 6, word counts beyond level 1, fees) is NOT here, so no page
// can show it. scripts/gates/hsk-facts-gate.mjs fails the build if a page states an exam number that is not in this file, or if
// a fact here has no chinesetest.cn source.

export const CHECKED_ON = "21 December 2026";

export const SRC = {
  launch: "https://www.chinesetest.cn/news/51336883",
  hsk: "https://www.chinesetest.cn/hsk",
  syllabus: "https://www.chinesetest.cn/syllabus",
  speaking: "https://www.chinesetest.cn/hskk",
  level: (n: 1 | 2 | 3 | 4 | 5 | 6) => `https://www.chinesetest.cn/HSK/${n}`,
  level79: "https://www.chinesetest.cn/HSK/7-9",
  speakingLevel: (n: 3 | 4 | 5 | 6) => `https://www.chinesetest.cn/HSKK/${n - 2}`,
} as const;

/** Headline facts, each a sentence we may show as written, with its source. */
export const HEADLINE = {
  launch: {
    text: "HSK 3.0 was officially launched worldwide on 13 December 2026.",
    source: SRC.launch,
  },
  framework: {
    text: "CTI upgraded the HSK from six levels to a “Three Stages, Nine Levels” framework covering elementary, intermediate and advanced proficiency.",
    source: SRC.hsk,
  },
  skills: {
    text: "The new HSK assesses five skills: listening, speaking, reading, writing, and translation at the advanced levels.",
    source: SRC.hsk,
  },
  syllabus: {
    text: "The test syllabus has five components: tasks, topics, vocabulary, grammar and Chinese characters.",
    source: SRC.hsk,
  },
  validity: {
    text: "CTI states that HSK scores are valid for two years from the test date.",
    source: SRC.level(1),
  },
  level79: {
    text: "HSK 7-9 is one paper. Its report rates you Below HSK 7, HSK 7, HSK 8 or HSK 9, with five skill scores from 0 to 100.",
    source: SRC.level79,
  },
  speakingSeparate: {
    text: "Speaking for HSK 3 to 6 is a separate test, the HSK Speaking Test (levels 3, 4, 5 and 6), taken as an audio recording.",
    source: SRC.speaking,
  },
} as const;

export interface Section {
  /** CTI's own section name where CTI gives one (speaking); otherwise "Section 1", "Section 2"… as on the CTI page. */
  name: string;
  items: number;
}

export interface Paper {
  skill: "LISTENING" | "READING" | "WRITING" | "SPEAKING" | "TRANSLATION";
  sections: Section[];
  items: number;
  /** As CTI words it: "about 12", "20", "approx. 15 (incl. 6 preparation)". */
  minutes: string;
}

export interface LevelFacts {
  totalItems: number;
  totalMinutes: string;
  papers: Paper[];
  /** Score report as CTI states it. */
  maxScore?: number;
  /** Only where CTI states it. HSK 5 and HSK 6 pages state no pass mark, so none is shown. */
  passMark?: number;
  answerSheetMinutes?: number;
  source: string;
  /** The separate HSK Speaking Test, levels 3 to 6. */
  speaking?: { totalItems: number; minutes: string; maxScore: number; passMark: number; sections: Section[]; source: string };
}

const S = (counts: number[]): Section[] => counts.map((items, i) => ({ name: `Section ${i + 1}`, items }));
const sum = (s: Section[]) => s.reduce((a, b) => a + b.items, 0);
const paper = (skill: Paper["skill"], counts: number[], minutes: string): Paper => ({ skill, sections: S(counts), items: sum(S(counts)), minutes });
const speaking3to6 = (n: 4 | 5 | 6, minutes: string) => ({
  totalItems: 5,
  minutes,
  maxScore: 100,
  passMark: 60,
  sections: [
    { name: "Listen and Retell", items: 2 },
    { name: "Picture Description", items: 1 },
    { name: "Answer the Questions", items: 2 },
  ],
  source: SRC.speakingLevel(n),
});

export const LEVEL_FACTS: Record<"HSK1" | "HSK2" | "HSK3" | "HSK4" | "HSK5" | "HSK6" | "HSK7_9", LevelFacts> = {
  HSK1: {
    totalItems: 40, totalMinutes: "35", maxScore: 200, passMark: 120, answerSheetMinutes: 3, source: SRC.level(1),
    papers: [paper("LISTENING", [5, 5, 5, 5], "about 12"), paper("READING", [5, 5, 5, 5], "20")],
  },
  HSK2: {
    totalItems: 60, totalMinutes: "55", maxScore: 300, passMark: 180, answerSheetMinutes: 3, source: SRC.level(2),
    papers: [paper("LISTENING", [5, 10, 10], "about 17"), paper("READING", [5, 5, 10, 5], "25"), paper("WRITING", [5, 5], "10")],
  },
  HSK3: {
    totalItems: 70, totalMinutes: "78", maxScore: 300, passMark: 180, answerSheetMinutes: 5, source: SRC.level(3),
    papers: [paper("LISTENING", [10, 10, 10], "about 23"), paper("READING", [10, 10, 10], "30"), paper("WRITING", [5, 5], "20")],
    speaking: {
      totalItems: 15, minutes: "approx. 15 (including 6 preparation)", maxScore: 100, passMark: 60, source: SRC.speakingLevel(3),
      sections: [
        { name: "Listen and Repeat", items: 8 },
        { name: "Picture Description", items: 5 },
        { name: "Answer the Questions", items: 2 },
      ],
    },
  },
  HSK4: {
    totalItems: 70, totalMinutes: "80", maxScore: 300, passMark: 180, answerSheetMinutes: 5, source: SRC.level(4),
    papers: [paper("LISTENING", [14, 18], "about 20"), paper("READING", [10, 15, 7], "30"), paper("WRITING", [5, 1], "25")],
    speaking: speaking3to6(4, "approx. 20 (including 10 preparation)"),
  },
  HSK5: {
    totalItems: 72, totalMinutes: "105", maxScore: 300, answerSheetMinutes: 5, source: SRC.level(5),
    papers: [paper("LISTENING", [19, 16], "about 25"), paper("READING", [10, 10, 15], "35"), paper("WRITING", [1, 1], "40")],
    speaking: speaking3to6(5, "approx. 23 (including 10 preparation)"),
  },
  HSK6: {
    totalItems: 82, totalMinutes: "120", maxScore: 300, answerSheetMinutes: 5, source: SRC.level(6),
    papers: [paper("LISTENING", [8, 20, 12], "about 30"), paper("READING", [10, 10, 20], "40"), paper("WRITING", [1, 1], "45")],
    speaking: speaking3to6(6, "approx. 23 (including 10 preparation)"),
  },
  HSK7_9: {
    // 60 objective + 31 subjective. Listening 10 / 9+3 / 15+3; reading 21 / 5 / 14; writing 1 / 1; translation 2 / 2; speaking 1 / 3 / 1.
    totalItems: 91, totalMinutes: "about 200", source: SRC.level79,
    papers: [
      paper("LISTENING", [10, 12, 18], "about 33"),
      paper("READING", [21, 5, 14], "50"),
      paper("WRITING", [1, 1], "55"),
      paper("TRANSLATION", [2, 2], "42"),
      paper("SPEAKING", [1, 3, 1], "about 20"),
    ],
  },
};

/** Level 1 vocabulary: 300 entries in CTI's online syllabus (Vocabulary tab, level 1 filter, last entry No. 300).
 *  Other levels' word, character and grammar counts are NOT confirmed and are deliberately absent. */
export const VOCAB_CONFIRMED: Partial<Record<keyof typeof LEVEL_FACTS, { words: number; source: string }>> = {
  HSK1: { words: 300, source: SRC.syllabus },
};
