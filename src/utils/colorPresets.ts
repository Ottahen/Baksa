import { ColorPresetId, VideoAdjustments } from '../types/baksa';

export interface ColorPreset {
  id: ColorPresetId;
  label: string;
  description: string;
  filter: string;
  adjustments: Partial<VideoAdjustments>;
}

export const COLOR_PRESETS: ColorPreset[] = [
  {
    id: 'neutral',
    label: 'Neutral',
    description: 'Reference playback with no grading offset.',
    filter: '',
    adjustments: { brightness: 1, contrast: 1, saturation: 1, hue: 0 },
  },
  {
    id: 'kodak2383',
    label: 'Print 2383',
    description: 'Deep theatrical shadows with subtle warm highlights.',
    filter: 'sepia(0.12)',
    adjustments: { brightness: 0.98, contrast: 1.12, saturation: 1.08, hue: -4 },
  },
  {
    id: 'bleach',
    label: 'Silver Retention',
    description: 'High contrast, restrained saturation, crisp midtones.',
    filter: 'grayscale(0.28)',
    adjustments: { brightness: 0.97, contrast: 1.24, saturation: 0.72, hue: 0 },
  },
  {
    id: 'noir',
    label: 'Monochrome',
    description: 'Classic black-and-white cinema tonal curve.',
    filter: 'grayscale(1)',
    adjustments: { brightness: 1.0, contrast: 1.22, saturation: 0, hue: 0 },
  },
  {
    id: 'tungsten',
    label: 'Warm Tungsten',
    description: 'Gentle amber lift ideal for late-night viewing.',
    filter: 'sepia(0.22)',
    adjustments: { brightness: 0.95, contrast: 1.04, saturation: 0.96, hue: -6 },
  },
  {
    id: 'slate',
    label: 'Cool Slate',
    description: 'Crisp Nordic cool balance with subtle shadow lift.',
    filter: 'sepia(0.08)',
    adjustments: { brightness: 1.02, contrast: 1.08, saturation: 0.88, hue: 14 },
  },
];

export function buildCssFilter(adj: VideoAdjustments): string {
  const preset = COLOR_PRESETS.find((p) => p.id === adj.colorPreset);
  const parts: string[] = [];
  if (adj.brightness !== 1) parts.push(`brightness(${adj.brightness.toFixed(2)})`);
  if (adj.contrast !== 1) parts.push(`contrast(${adj.contrast.toFixed(2)})`);
  if (adj.saturation !== 1) parts.push(`saturate(${adj.saturation.toFixed(2)})`);
  if (adj.hue !== 0) parts.push(`hue-rotate(${adj.hue}deg)`);
  if (preset?.filter) parts.push(preset.filter);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export const EQ_FREQUENCIES = [
  31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000,
] as const;

export const EQ_LABELS = [
  '31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k',
] as const;

export const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  Cinema: [4, 3, 2, 0, -1, 0, 1.5, 2.5, 2, 1],
  'Dialogue Boost': [-2, -2, -1, 1, 3, 4.5, 4, 2.5, 1, 0],
  'Late Night': [-3, -2, -1, 0.5, 2, 2.5, 1.5, 0, -2, -3],
  'Warm Bass': [5.5, 4.5, 3, 1.5, 0, -0.5, 0, 0.5, 1, 0.5],
  Studio: [1.5, 1, 0, 0, 0, 0.5, 1.5, 2, 1.5, 1],
};
