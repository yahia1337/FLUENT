export const DEFAULT_WAVEFORM_BAR_COUNT = 28;

export const IDLE_WAVEFORM_LEVELS: readonly number[] = [
  0.18, 0.24, 0.3, 0.22, 0.34, 0.42, 0.28, 0.46, 0.36, 0.52, 0.38, 0.48, 0.3, 0.44,
  0.44, 0.3, 0.48, 0.38, 0.52, 0.36, 0.46, 0.28, 0.42, 0.34, 0.22, 0.3, 0.24, 0.18,
];

const TEXT_INPUT_TYPES = new Set([
  '',
  'text',
  'search',
  'email',
  'url',
  'tel',
  'password',
  'number',
]);

/**
 * Maps an AnalyserNode frequency bin array (0..255) into normalized bar heights [0.14..1.0].
 * Safely handles empty arrays, invalid numbers, and narrow bar counts.
 */
export function computeWaveformBarLevels(
  frequencyBytes: ArrayLike<number> | null | undefined,
  barCount = DEFAULT_WAVEFORM_BAR_COUNT
): number[] {
  const safeCount = Number.isFinite(barCount) && barCount > 0 ? Math.min(64, Math.floor(barCount)) : DEFAULT_WAVEFORM_BAR_COUNT;

  if (!frequencyBytes || frequencyBytes.length === 0) {
    return Array.from({ length: safeCount }, (_, idx) => {
      const idle = IDLE_WAVEFORM_LEVELS[idx % IDLE_WAVEFORM_LEVELS.length] ?? 0.22;
      return idle;
    });
  }

  // Human voice energy sits predominantly in the lower 70% of FFT bins
  const usableBins = Math.max(1, Math.floor(frequencyBytes.length * 0.72));
  const result: number[] = [];

  for (let i = 0; i < safeCount; i++) {
    const startBin = Math.floor((i * usableBins) / safeCount);
    const endBin = Math.max(startBin + 1, Math.floor(((i + 1) * usableBins) / safeCount));
    let sum = 0;
    let count = 0;
    for (let b = startBin; b < endBin && b < frequencyBytes.length; b++) {
      const raw = frequencyBytes[b];
      if (typeof raw === 'number' && Number.isFinite(raw)) {
        sum += Math.max(0, Math.min(255, raw));
        count += 1;
      }
    }
    const avgNormalized = count > 0 ? sum / (count * 255) : 0;
    // Slight perceptual boost so quiet mobile microphones still animate clearly
    const boosted = Math.pow(avgNormalized, 0.72);
    const clamped = Math.max(0.14, Math.min(1, Number((0.14 + boosted * 0.86).toFixed(3))));
    result.push(clamped);
  }

  return result;
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '0:00';
  }
  const rounded = Math.floor(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs < 10 ? `0${secs}` : secs}`;
}

export function clampAudioProgress(currentTime: number, duration: number): number {
  if (!Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) {
    return 0;
  }
  if (currentTime <= 0) return 0;
  if (currentTime >= duration) return 1;
  return Math.max(0, Math.min(1, currentTime / duration));
}

export interface EditableElementLike {
  tagName?: string;
  getAttribute?: (name: string) => string | null;
  isContentEditable?: boolean;
}

export function isEditableTextElement(
  target: EventTarget | EditableElementLike | null | undefined
): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as EditableElementLike;
  if (el.isContentEditable) return true;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'TEXTAREA') return true;
  if (tag === 'INPUT') {
    const rawType = el.getAttribute?.('type') ?? '';
    return TEXT_INPUT_TYPES.has(rawType.toLowerCase());
  }
  return false;
}

export function isMobileKeyboardLikelyOpen(params: {
  viewportWidth?: number | null;
  visualViewportHeight?: number | null;
  baselineViewportHeight?: number | null;
  isInputFocused?: boolean;
}): boolean {
  const {
    viewportWidth,
    visualViewportHeight,
    baselineViewportHeight,
    isInputFocused = false,
  } = params;

  const isMobileWidth =
    typeof viewportWidth === 'number' && Number.isFinite(viewportWidth)
      ? viewportWidth < 1024
      : true;

  if (!isMobileWidth) return false;

  if (
    typeof visualViewportHeight === 'number' &&
    Number.isFinite(visualViewportHeight) &&
    typeof baselineViewportHeight === 'number' &&
    Number.isFinite(baselineViewportHeight) &&
    baselineViewportHeight > 0
  ) {
    const delta = baselineViewportHeight - visualViewportHeight;
    if (delta >= 120 || visualViewportHeight / baselineViewportHeight < 0.78) {
      return true;
    }
  }

  return isInputFocused && (typeof viewportWidth === 'number' ? viewportWidth < 768 : false);
}

export function computeConversationThreadMaxHeight(params: {
  viewportHeight?: number | null;
  isCompactScreen: boolean;
  keyboardOpen: boolean;
}): string {
  const { viewportHeight, isCompactScreen, keyboardOpen } = params;
  if (keyboardOpen) {
    if (typeof viewportHeight === 'number' && Number.isFinite(viewportHeight) && viewportHeight > 0) {
      const clampedPx = Math.max(150, Math.min(320, Math.round(viewportHeight * 0.34)));
      return `${clampedPx}px`;
    }
    return '190px';
  }
  return isCompactScreen ? 'min(54dvh, 420px)' : '430px';
}
