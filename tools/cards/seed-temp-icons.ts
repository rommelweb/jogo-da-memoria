import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { CARD_CATALOG, DECK_THEMES, type DeckTheme } from '../../shared/src/protocol.ts';

const EMOJI_BY_CARD: Record<DeckTheme, Record<string, string>> = {
  enchanted: {
    unicorn: '🦄',
    princess: '👸',
    castle: '🏰',
    crown: '👑',
    wand: '🪄',
    carriage: '🎠',
    gem: '💎',
    mirror: '🪞',
    tiara: '👑',
    rose: '🌹',
    key: '🗝️',
    pegasus: '🐎',
    book: '📖',
    heart: '💖',
    star: '⭐',
    swan: '🦢',
    mooncat: '🐱',
    lantern: '🏮',
  },
  fairy_garden: {
    fairy: '🧚',
    butterfly: '🦋',
    flower: '🌸',
    mushroom: '🍄',
    firefly: '🪲',
    rainbow: '🌈',
    leaf: '🍃',
    ladybug: '🐞',
    bird: '🐦',
    dew: '💧',
    moon: '🌙',
    sun: '☀️',
    clover: '🍀',
    treehouse: '🏡',
    gate: '⛩️',
    lily: '🪷',
    sparkles: '✨',
    crown: '👑',
  },
  castle_party: {
    cake: '🎂',
    balloon: '🎈',
    gift: '🎁',
    confetti: '🎉',
    carousel: '🎠',
    lollipop: '🍭',
    cupcake: '🧁',
    candyjar: '🍬',
    hat: '🎩',
    pinwheel: '🌀',
    drum: '🥁',
    trumpet: '🎺',
    ribbon: '🎀',
    cottoncandy: '🍡',
    ticket: '🎟️',
    circus: '🎪',
    juice: '🧃',
    photo: '📸',
  },
};

const SOURCES = [
  (codepoint: string) => `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/${codepoint}.svg`,
  (codepoint: string) => `https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/svg/${codepoint}.svg`,
];

function emojiToCodepoint(emoji: string): string {
  return [...emoji]
    .map((char) => char.codePointAt(0)?.toString(16))
    .filter((part): part is string => Boolean(part) && part !== 'fe0f')
    .join('-');
}

async function fetchSvgForEmoji(emoji: string): Promise<string | null> {
  const codepoint = emojiToCodepoint(emoji);
  if (!codepoint) {
    return null;
  }

  for (const source of SOURCES) {
    const url = source(codepoint);
    try {
      const response = await fetch(url);
      if (!response.ok) {
        continue;
      }
      const body = await response.text();
      if (body.includes('<svg')) {
        return body;
      }
    } catch {
      // Tenta a proxima origem.
    }
  }

  return null;
}

function fallbackSvg(): string {
  return [
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 72 72'>",
    "  <path d='M36 8 L44 28 L66 28 L48 42 L54 64 L36 50 L18 64 L24 42 L6 28 L28 28 Z' fill='#ffcc4d'/>",
    "  <circle cx='36' cy='36' r='10' fill='#fff3c4'/>",
    '</svg>',
  ].join('\n');
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  let createdCount = 0;

  for (const deckTheme of DECK_THEMES) {
    for (const card of CARD_CATALOG[deckTheme]) {
      const emoji = EMOJI_BY_CARD[deckTheme][card.cardKey];
      if (!emoji) {
        throw new Error(`Emoji nao mapeado para ${deckTheme}/${card.cardKey}.`);
      }

      const outputPath = path.resolve(rootDir, 'client', 'assets-src', 'icons-temp', deckTheme, `${card.cardKey}.svg`);
      await mkdir(path.dirname(outputPath), { recursive: true });

      const svg = (await fetchSvgForEmoji(emoji)) ?? fallbackSvg();
      await writeFile(outputPath, svg, 'utf8');
      createdCount += 1;
    }
  }

  console.log(`Icones temporarios gerados: ${createdCount}.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Erro desconhecido ao criar icones temporarios.');
  process.exit(1);
});
