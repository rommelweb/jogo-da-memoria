import { readFile } from 'node:fs/promises';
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

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const errors: string[] = [];
  const expectedPaths = new Set<string>();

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
    }
  }

  const expectedTotal = DECK_THEMES.reduce((sum, deckTheme) => sum + CARD_CATALOG[deckTheme].length, 0);
  if (expectedPaths.size !== expectedTotal) {
    errors.push(`[catalogo] Total de assetPath unicos (${expectedPaths.size}) difere do total esperado (${expectedTotal}).`);
  }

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
