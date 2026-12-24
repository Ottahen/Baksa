import { SubtitleCue, SubtitleTrack } from '../types/baksa';

function parseTimestamp(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length === 3) {
    const h = parseFloat(parts[0]) || 0;
    const m = parseFloat(parts[1]) || 0;
    const s = parseFloat(parts[2]) || 0;
    return h * 3600 + m * 60 + s;
  }
  if (parts.length === 2) {
    const m = parseFloat(parts[0]) || 0;
    const s = parseFloat(parts[1]) || 0;
    return m * 60 + s;
  }
  return parseFloat(cleaned) || 0;
}

function stripAssTags(text: string): string {
  return text
    .replace(/\{[^}]*\}/g, '')
    .replace(/\\N/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\h/g, ' ')
    .trim();
}

function stripHtmlTags(text: string): string {
  return text
    .replace(/<\/?(?:i|b|u|font|c|v|lang)[^>]*>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function makeId(index: number): string {
  return `cue-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

export function parseSrtOrVtt(content: string): SubtitleCue[] {
  const normalized = content
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const lines = normalized.split('\n');
  const cues: SubtitleCue[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line || line === 'WEBVTT' || line.startsWith('NOTE') || line.startsWith('STYLE')) {
      i++;
      continue;
    }

    // Check if current or next line contains the arrow timing marker
    let timeLine = '';
    if (line.includes('-->')) {
      timeLine = line;
      i++;
    } else if (i + 1 < lines.length && lines[i + 1].includes('-->')) {
      timeLine = lines[i + 1].trim();
      i += 2;
    } else {
      i++;
      continue;
    }

    const [startRaw, endPart] = timeLine.split('-->');
    if (!startRaw || !endPart) continue;
    const endRaw = endPart.trim().split(/\s+/)[0];

    const textLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== '') {
      textLines.push(lines[i]);
      i++;
    }

    const text = stripHtmlTags(textLines.join('\n'));
    const start = parseTimestamp(startRaw);
    const end = Math.max(start + 0.1, parseTimestamp(endRaw));

    if (text) {
      cues.push({
        id: makeId(cues.length),
        start,
        end,
        text,
      });
    }
  }

  return cues.sort((a, b) => a.start - b.start);
}

export function parseAss(content: string): SubtitleCue[] {
  const normalized = content
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const lines = normalized.split('\n');
  const cues: SubtitleCue[] = [];
  let inEvents = false;
  let formatCols: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^\[Events\]/i.test(line)) {
      inEvents = true;
      continue;
    }
    if (inEvents && line.startsWith('[')) {
      inEvents = false;
      continue;
    }
    if (!inEvents) continue;

    if (line.toLowerCase().startsWith('format:')) {
      formatCols = line
        .slice(7)
        .split(',')
        .map((c) => c.trim().toLowerCase());
      continue;
    }

    if (line.toLowerCase().startsWith('dialogue:')) {
      const payload = line.slice(9).trim();
      const expectedParts = formatCols.length || 10;
      const values: string[] = [];
      let cursor = 0;

      for (let p = 0; p < expectedParts - 1; p++) {
        const comma = payload.indexOf(',', cursor);
        if (comma === -1) break;
        values.push(payload.slice(cursor, comma).trim());
        cursor = comma + 1;
      }
      values.push(payload.slice(cursor));

      const startIdx = formatCols.indexOf('start');
      const endIdx = formatCols.indexOf('end');
      const textIdx = formatCols.indexOf('text');

      const startStr = values[startIdx >= 0 ? startIdx : 1] || '0:00:00.00';
      const endStr = values[endIdx >= 0 ? endIdx : 2] || '0:00:02.00';
      const textRaw = values[textIdx >= 0 ? textIdx : values.length - 1] || '';

      const text = stripAssTags(textRaw);
      const start = parseTimestamp(startStr);
      const end = Math.max(start + 0.1, parseTimestamp(endStr));

      if (text) {
        cues.push({
          id: makeId(cues.length),
          start,
          end,
          text,
        });
      }
    }
  }

  return cues.sort((a, b) => a.start - b.start);
}

export function parseSubtitleFile(fileName: string, content: string): SubtitleTrack {
  const lower = fileName.toLowerCase();
  const format: 'srt' | 'vtt' | 'ass' = lower.endsWith('.ass') || lower.endsWith('.ssa')
    ? 'ass'
    : lower.endsWith('.vtt')
    ? 'vtt'
    : 'srt';

  const cues = format === 'ass' ? parseAss(content) : parseSrtOrVtt(content);
  const label = fileName.replace(/\.(srt|vtt|ass|ssa)$/i, '');

  return {
    id: `sub-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    language: 'Custom',
    format,
    source: 'user',
    cues,
  };
}

export function getActiveCues(
  track: SubtitleTrack | undefined,
  currentTime: number,
  offsetSeconds: number
): SubtitleCue[] {
  if (!track) return [];
  const adjustedTime = currentTime - offsetSeconds;
  return track.cues.filter(
    (cue) => adjustedTime >= cue.start && adjustedTime <= cue.end
  );
}

export function formatTimecode(seconds: number, includeMs = false): string {
  if (!Number.isFinite(seconds) || seconds < 0) return includeMs ? '00:00.000' : '00:00';
  const totalSec = Math.floor(seconds);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const ms = Math.floor((seconds - totalSec) * 1000);

  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  const base = hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
  return includeMs ? `${base}.${String(ms).padStart(3, '0')}` : base;
}

function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function formatVttTimestamp(seconds: number): string {
  return formatSrtTimestamp(seconds).replace(',', '.');
}

export function exportCuesToSrt(cues: SubtitleCue[], offsetSeconds = 0): string {
  return cues
    .map((cue, index) => {
      const start = formatSrtTimestamp(cue.start + offsetSeconds);
      const end = formatSrtTimestamp(cue.end + offsetSeconds);
      return `${index + 1}\n${start} --> ${end}\n${cue.text}`;
    })
    .join('\n\n');
}

export function exportCuesToVtt(cues: SubtitleCue[], offsetSeconds = 0): string {
  const body = cues
    .map((cue) => {
      const start = formatVttTimestamp(cue.start + offsetSeconds);
      const end = formatVttTimestamp(cue.end + offsetSeconds);
      return `${start} --> ${end}\n${cue.text}`;
    })
    .join('\n\n');
  return `WEBVTT\n\n${body}`;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
