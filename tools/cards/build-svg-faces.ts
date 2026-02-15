import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { CARD_CATALOG, DECK_THEMES, type DeckTheme } from '../../shared/src/protocol.ts';

type SourceMode = 'temp' | 'licensed';

const ICON_SLOT = {
  width: 252,
  height: 252,
  centerX: 240,
  centerY: 320,
};

const SOURCE_FLAG = '--source=';

function resolveSourceMode(args: string[]): SourceMode {
  const sourceArg = args.find((arg) => arg.startsWith(SOURCE_FLAG));
  if (!sourceArg) {
    return 'temp';
  }
  const value = sourceArg.slice(SOURCE_FLAG.length);
  if (value === 'temp' || value === 'licensed') {
    return value;
  }
  throw new Error(`Fonte invalida: "${value}". Use --source=temp ou --source=licensed.`);
}

function parseViewBox(viewBoxValue: string): { width: number; height: number } {
  const parts = viewBoxValue
    .split(/\s+/)
    .map((part) => Number(part))
    .filter((part) => Number.isFinite(part));
  if (parts.length !== 4) {
    throw new Error(`viewBox invalido: "${viewBoxValue}"`);
  }
  const width = parts[2];
  const height = parts[3];
  if (width <= 0 || height <= 0) {
    throw new Error(`viewBox com largura/altura invalidas: "${viewBoxValue}"`);
  }
  return { width, height };
}

function extractSvgContent(svgText: string): { inner: string; width: number; height: number } {
  const match = svgText.match(/<svg\b[^>]*viewBox=["']([^"']+)["'][^>]*>([\s\S]*?)<\/svg>/i);
  if (!match) {
    throw new Error('Nao foi possivel localizar <svg viewBox="..."> no icone fonte.');
  }
  const { width, height } = parseViewBox(match[1]);
  const inner = match[2].trim();
  return { inner, width, height };
}

function buildIconGroup(iconInner: string, iconWidth: number, iconHeight: number): string {
  const scale = Math.min(ICON_SLOT.width / iconWidth, ICON_SLOT.height / iconHeight);
  const widthScaled = iconWidth * scale;
  const heightScaled = iconHeight * scale;
  const x = ICON_SLOT.centerX - widthScaled / 2;
  const y = ICON_SLOT.centerY - heightScaled / 2;

  return [
    `<g class="icon-group" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(5)})">`,
    iconInner,
    '</g>',
  ].join('\n');
}

async function readTemplate(rootDir: string, deckTheme: DeckTheme): Promise<string> {
  const templateName = `${deckTheme}-face.svg`;
  const templatePath = path.resolve(rootDir, 'client', 'assets-src', 'templates', templateName);
  return readFile(templatePath, 'utf8');
}

function resolveIconSourcePath(rootDir: string, sourceMode: SourceMode, deckTheme: DeckTheme, cardKey: string): string {
  return path.resolve(rootDir, 'client', 'assets-src', `icons-${sourceMode}`, deckTheme, `${cardKey}.svg`);
}

function resolveOutputPath(rootDir: string, assetPath: string): string {
  const normalized = assetPath.replace(/^\/+/, '');
  return path.resolve(rootDir, 'client', 'public', normalized);
}

async function main(): Promise<void> {
  const sourceMode = resolveSourceMode(process.argv.slice(2));
  const rootDir = process.cwd();
  let generatedCount = 0;

  for (const deckTheme of DECK_THEMES) {
    const template = await readTemplate(rootDir, deckTheme);
    if (!template.includes('{{ICON_GROUP}}')) {
      throw new Error(`Template ${deckTheme}-face.svg nao possui o marcador {{ICON_GROUP}}.`);
    }

    for (const card of CARD_CATALOG[deckTheme]) {
      const iconPath = resolveIconSourcePath(rootDir, sourceMode, deckTheme, card.cardKey);
      const outputPath = resolveOutputPath(rootDir, card.assetPath);
      const iconRaw = await readFile(iconPath, 'utf8');
      const icon = extractSvgContent(iconRaw);
      const iconGroup = buildIconGroup(icon.inner, icon.width, icon.height);
      const outputSvg = template.replace('{{ICON_GROUP}}', iconGroup);

      await mkdir(path.dirname(outputPath), { recursive: true });
      await writeFile(outputPath, outputSvg, 'utf8');
      generatedCount += 1;
    }
  }

  console.log(`Cartas geradas com sucesso: ${generatedCount} arquivos (fonte: ${sourceMode}).`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Erro desconhecido ao gerar cartas.');
  process.exit(1);
});
