import { Howl, Howler } from 'howler';

type SoundName = 'startRound' | 'flip' | 'match' | 'mismatch' | 'roundWin' | 'turnAlert';

interface ToneStep {
  frequency: number;
  durationMs: number;
  gain?: number;
}

function createToneDataUrl(steps: ToneStep[], sampleRate = 22050): string {
  const totalSamples = steps.reduce((sum, step) => sum + Math.floor((step.durationMs / 1000) * sampleRate), 0);
  const bytesPerSample = 2;
  const dataSize = totalSamples * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) {
      view.setUint8(offset + index, value.charCodeAt(index));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let sampleOffset = 44;
  let globalSample = 0;
  steps.forEach((step) => {
    const stepSamples = Math.floor((step.durationMs / 1000) * sampleRate);
    const gain = step.gain ?? 0.4;
    for (let sample = 0; sample < stepSamples; sample += 1) {
      const t = sample / sampleRate;
      const phase = 2 * Math.PI * step.frequency * t;
      const envelope = Math.max(0, 1 - sample / stepSamples);
      const value = Math.sin(phase) * gain * envelope;
      const intSample = Math.max(-1, Math.min(1, value)) * 32767;
      view.setInt16(sampleOffset, intSample, true);
      sampleOffset += bytesPerSample;
      globalSample += 1;
    }
  });

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 8192;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

export class GameSfx {
  private enabled = true;

  private sounds: Record<SoundName, Howl>;

  constructor() {
    this.sounds = {
      startRound: new Howl({
        src: [createToneDataUrl([{ frequency: 440, durationMs: 80 }, { frequency: 620, durationMs: 110 }])],
        volume: 0.35,
      }),
      flip: new Howl({
        src: [createToneDataUrl([{ frequency: 700, durationMs: 60, gain: 0.3 }])],
        volume: 0.25,
      }),
      match: new Howl({
        src: [createToneDataUrl([{ frequency: 520, durationMs: 70 }, { frequency: 760, durationMs: 130 }])],
        volume: 0.4,
      }),
      mismatch: new Howl({
        src: [createToneDataUrl([{ frequency: 220, durationMs: 90 }, { frequency: 170, durationMs: 110, gain: 0.35 }])],
        volume: 0.3,
      }),
      roundWin: new Howl({
        src: [
          createToneDataUrl([
            { frequency: 523, durationMs: 110 },
            { frequency: 659, durationMs: 110 },
            { frequency: 784, durationMs: 140 },
          ]),
        ],
        volume: 0.42,
      }),
      turnAlert: new Howl({
        src: [createToneDataUrl([{ frequency: 880, durationMs: 80, gain: 0.25 }])],
        volume: 0.22,
      }),
    };
  }

  preload(): void {
    Object.values(this.sounds).forEach((sound) => sound.load());
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    Howler.mute(!enabled);
  }

  playStartRound(): void {
    this.play('startRound');
  }

  playFlip(): void {
    this.play('flip');
  }

  playMatch(): void {
    this.play('match');
  }

  playMismatch(): void {
    this.play('mismatch');
  }

  playRoundWin(): void {
    this.play('roundWin');
  }

  playTurnAlert(): void {
    this.play('turnAlert');
  }

  dispose(): void {
    Object.values(this.sounds).forEach((sound) => sound.unload());
  }

  private play(name: SoundName): void {
    if (!this.enabled) {
      return;
    }
    this.sounds[name].play();
  }
}
