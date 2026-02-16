import { access, readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import process from 'node:process';
import { CARD_CATALOG, DECK_THEMES } from '../../shared/src/protocol.ts';

const OLD_PLACEHOLDER_PATTERNS = [
  /circle\s+cx=['"]240['"]\s+cy=['"]310['"]\s+r=['"]150['"]/i,
  /circle\s+cx=['"]240['"]\s+cy=['"]310['"]\s+r=['"]116['"]/i,
  /radialGradient\s+id=['"]shine['"]/i,
  /linearGradient\s+id=['"]bg['"]/i,
];

function toPublicPath(rootDir: string, assetPath: string): string {
  return path.resolve(rootDir, 'client', 'public', assetPath.replace(/^\/+/, ''));
}

function toSourcePath(rootDir: string, sourceMode: 'temp' | 'licensed', deckTheme: string, cardKey: string): string {
  return path.resolve(rootDir, 'client', 'assets-src', `icons-${sourceMode}`, deckTheme, `${cardKey}.svg`);
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function hashContent(content: string): string {
  return createHash('sha256').update(content).digest('hex');
}

async function validateSourceIconDuplicates(rootDir: string, sourceMode: 'temp' | 'licensed', errors: string[]): Promise<void> {
  for (const deckTheme of DECK_THEMES) {
    const deckDir = path.resolve(rootDir, 'client', 'assets-src', `icons-${sourceMode}`, deckTheme);
    if (!(await exists(deckDir))) {
      continue;
    }

    if (sourceMode === 'licensed') {
      const files = await readdir(deckDir);
      const hasAnySvg = files.some((fileName) => fileName.toLowerCase().endsWith('.svg'));
      if (!hasAnySvg) {
        continue;
      }
    }

    const hashByCard = new Map<string, string>();
    for (const card of CARD_CATALOG[deckTheme]) {
      const sourcePath = toSourcePath(rootDir, sourceMode, deckTheme, card.cardKey);
      if (!(await exists(sourcePath))) {
        if (sourceMode === 'temp') {
          errors.push(`[fonte-ausente] ${sourcePath}`);
        }
        continue;
      }

      const content = await readFile(sourcePath, 'utf8');
      const hash = hashContent(content);
      const previousCardKey = hashByCard.get(hash);
      if (previousCardKey && previousCardKey !== card.cardKey) {
        errors.push(
          `[fonte-duplicada] mode=${sourceMode} deck=${deckTheme}: ${previousCardKey}.svg == ${card.cardKey}.svg`
        );
      } else {
        hashByCard.set(hash, card.cardKey);
      }
    }
  }
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const errors: string[] = [];
  const expectedPaths = new Set<string>();
  const outputHashesByDeck = new Map<string, Map<string, { cardKey: string; assetPath: string }>>();

  for (const deckTheme of DECK_THEMES) {
    for (const card of CARD_CATALOG[deckTheme]) {
      const key = `${deckTheme}:${card.cardKey}`;
      if (expectedPaths.has(card.assetPath)) {
        errors.push(`[duplicado] assetPath repetido em ${key}: ${card.assetPath}`);
      }
      expectedPaths.add(card.assetPath);

      const diskPath = toPublicPath(rootDir, card.assetPath);
      let content = '';

      try {
        content = await readFile(diskPath, 'utf8');
      } catch {
        errors.push(`[ausente] ${diskPath}`);
        continue;
      }

      if (/<text\b/i.test(content)) {
        errors.push(`[texto-proibido] ${diskPath} contem tag <text>.`);
      }

      for (const pattern of OLD_PLACEHOLDER_PATTERNS) {
        if (pattern.test(content)) {
          errors.push(`[placeholder-antigo] ${diskPath} ainda contem traços da arte antiga.`);
          break;
        }
      }

      if (!/class=['"]icon-group['"]/i.test(content)) {
        errors.push(`[sem-icon-group] ${diskPath} nao foi gerado pelo pipeline atual.`);
      }

      const outputHash = hashContent(content);
      const outputHashByDeck = outputHashesByDeck.get(deckTheme) ?? new Map<string, { cardKey: string; assetPath: string }>();
      const previousEntry = outputHashByDeck.get(outputHash);
      if (previousEntry && previousEntry.cardKey !== card.cardKey) {
        errors.push(
          `[arte-duplicada] deck ${deckTheme}: ${previousEntry.assetPath} == ${card.assetPath} (${previousEntry.cardKey} == ${card.cardKey})`
        );
      } else {
        outputHashByDeck.set(outputHash, { cardKey: card.cardKey, assetPath: card.assetPath });
      }
      outputHashesByDeck.set(deckTheme, outputHashByDeck);
    }
  }

  const expectedTotal = DECK_THEMES.reduce((sum, deckTheme) => sum + CARD_CATALOG[deckTheme].length, 0);
  if (expectedPaths.size !== expectedTotal) {
    errors.push(`[catalogo] Total de assetPath unicos (${expectedPaths.size}) difere do total esperado (${expectedTotal}).`);
  }

  await validateSourceIconDuplicates(rootDir, 'temp', errors);
  await validateSourceIconDuplicates(rootDir, 'licensed', errors);

  if (errors.length > 0) {
    console.error(`Validacao falhou com ${errors.length} erro(s):`);
    for (const error of errors) {
      console.error(`- ${error}`);
    }
    process.exit(1);
  }

  console.log(`Validacao OK: ${expectedTotal} cartas SVG encontradas e validadas.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Erro desconhecido na validacao.');
  process.exit(1);
});
