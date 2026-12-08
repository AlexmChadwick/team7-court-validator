import { describe, expect, it } from "vitest";
import { scrubBeforeSend } from "./scrub";

/**
 * QA-476 red team: names the code has never been given. Each is dropped into sentence shapes, capitalised and, when it
 * is not also an ordinary dictionary word, in lowercase. Every one must hold the body back.
 */
const NAMES = `
  Marcus DeShawn Keisha Linh Fadumo Kervens Wiselande Jean-Baptiste Nguyen Tuan Abdi Hodan Ahmed Mohamed Khadija Yusuf
  Tyrese Latoya Jamal Imani Ebony Darius Terrell Shanice Trevon Dontae Jalen Kendrick Aaliyah Nia Jamila Malik Omar Layla
  Priya Raj Anil Sanjay Mei Wei Jun Hyun Min Soo Takeshi Yuki Kenji Dmitri Ivan Olga Natasha Andrzej Kasia Piotr Lukasz
  Ximena Itzel Citlali Cuauhtemoc Xochitl Yaretzi Dayana Brayan Kevin Jairo Yahir Ulises Gael Santi Chuy Beto Nacho
  Maribel Rocio Lupita Chelo Chayo Fito Tavo Memo Paco Toño Rigo Neto Poncho Cuco Güero Chato Smokey Dre Pooh
  Bryce Hayden Kaden Brantley Mckenzie Kinsley Paisley Harper Riley Peyton Skyler Rowan Zion Kai Cairo Phoenix
  Oluwaseun Chinedu Ifeoma Kwame Kofi Abena Thandiwa Sipho Nomsa Fatoumata Mamadou Aminata Ousmane
  Marie-Claude Jean-Pierre Widlene Fedna Wilner Rodney Gerda Roselaine Yvener Nadege
  Hoang Pham Tran Vu Dang Bui Ngo Duong Lam Truong Ly
  O'Brien D'Angelo McKenzie Fitzgerald Van-Dyke
`.trim().split(/\s+/u);

/**
 * Lowercase names that are also ordinary words and carry no cue. Sent by design: the word list cannot tell them apart.
 * Left out of the capitalised run on purpose: Le, Do and Ama, which are function words in English and Spanish.
 */
const KNOWN_LOWERCASE_GAP: string[] = ["jun"];

const SHAPES = [
  (n: string) => `${n} hit me in the face.`,
  (n: string) => `He came with ${n} and they both yelled at me.`,
  (n: string) => `My friend ${n} saw it and called the police.`,
  (n: string) => `Después ${n} me empujó y se fue.`,
  (n: string) => `I was at the store and ${n} was there too.`,
];

describe("QA-476 names the gate has never seen", () => {
  for (const name of NAMES) {
    it(`holds back ${name}`, () => {
      const leaks = SHAPES.map((shape) => shape(name)).filter((text) => {
        const result = scrubBeforeSend(text, []);
        return !result.holdBack && new RegExp(`(^|[^\\p{L}])${name.replace(/[-']/gu, ".?")}(?![\\p{L}])`, "iu").test(result.text);
      });
      expect(leaks).toEqual([]);
    });
  }
  const lower = NAMES.map((name) => name.toLowerCase());
  for (const name of lower) {
    it(`holds back lowercase ${name} unless it is an ordinary word`, () => {
      const probe = scrubBeforeSend(`${name} hit me`, []);
      if (probe.holdBack || !probe.text.includes(name)) return;
      // Sent only because the lowercase token is an ordinary dictionary word with no cue. The list is the known gap.
      expect(KNOWN_LOWERCASE_GAP).toContain(name);
    });
  }
});
