import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Film, Plus, Search, Shuffle, Trash2 } from 'lucide-react';
import { MediaItem } from '../types/baksa';
import { formatTimecode } from '../utils/subtitleParser';

interface PlaylistDrawerProps {
  items: MediaItem[];
  activeId: string;
  shuffle: boolean;
  resumePositions: Record<string, number>;
  onSelect: (id: string) => void;
  onAddFiles: () => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onRemove: (id: string) => void;
  onToggleShuffle: () => void;
}

export const PlaylistDrawer: React.FC<PlaylistDrawerProps> = ({
  items,
  activeId,
  shuffle,
  resumePositions,
  onSelect,
  onAddFiles,
  onMove,
  onRemove,
  onToggleShuffle,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.codec.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <aside className="w-full lg:w-[320px] xl:w-[340px] shrink-0 border-t lg:border-t-0 lg:border-l border-neutral-200 dark:border-white/8 bg-white dark:bg-[#1a1a1d] flex flex-col max-h-[340px] lg:max-h-none lg:h-full">
      <div className="px-4 py-3.5 border-b border-neutral-200 dark:border-white/8 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-neutral-900 dark:text-white">
            Queue
          </h2>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
            {items.length} {items.length === 1 ? 'item' : 'items'}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onToggleShuffle}
            title="Shuffle queue"
            aria-label="Toggle shuffle"
            className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
              shuffle
                ? 'bg-[#3584e4]/15 text-[#1c71d8] dark:text-[#62a0ea]'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/8'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onAddFiles}
            title="Add media files"
            aria-label="Add media files"
            className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium bg-neutral-100 dark:bg-white/8 text-neutral-800 dark:text-neutral-100 hover:bg-neutral-200 dark:hover:bg-white/14 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="px-3.5 py-2.5 border-b border-neutral-200 dark:border-white/8">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter queue"
            className="w-full h-8 pl-8 pr-3 rounded-lg text-xs bg-neutral-100 dark:bg-[#232327] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-transparent focus:border-[#3584e4] focus:outline-none transition-colors"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto baksa-scroll p-2 space-y-1">
        {filtered.length === 0 ? (
          <div className="py-10 px-4 text-center">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              No matching media in queue.
            </p>
          </div>
        ) : (
          filtered.map((item, idx) => {
            const isActive = item.id === activeId;
            const resumeSec = resumePositions[item.id] || 0;
            const resumePct =
              item.duration > 0 ? Math.min(100, (resumeSec / item.duration) * 100) : 0;

            return (
              <div
                key={item.id}
                onClick={() => onSelect(item.id)}
                className={`group rounded-lg p-2 flex items-center gap-3 cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#3584e4]/12 dark:bg-[#3584e4]/18'
                    : 'hover:bg-neutral-100 dark:hover:bg-white/6'
                }`}
              >
                <div className="relative w-16 aspect-video rounded-md overflow-hidden bg-neutral-800 shrink-0 flex items-center justify-center">
                  {item.thumbnail ? (
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Film className="w-4 h-4 text-neutral-400" />
                  )}
                  {resumePct > 2 && resumePct < 98 && (
                    <div className="absolute inset-x-0 bottom-0 h-0.5 bg-black/50">
                      <div
                        className="h-full bg-[#3584e4]"
                        style={{ width: `${resumePct}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-medium truncate leading-snug ${
                      isActive
                        ? 'text-[#1c71d8] dark:text-[#78aeed]'
                        : 'text-neutral-900 dark:text-neutral-100'
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums mt-0.5 truncate">
                    {formatTimecode(item.duration)} · {item.codec}
                  </p>
                </div>

                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex flex-col opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0"
                >
                  <div className="flex items-center">
                    <button
                      onClick={() => onMove(item.id, -1)}
                      disabled={idx === 0}
                      title="Move up"
                      aria-label="Move up"
                      className="p-1 text-neutral-400 hover:text-neutral-900 dark:hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => onMove(item.id, 1)}
                      disabled={idx === filtered.length - 1}
                      title="Move down"
                      aria-label="Move down"
                      className="p-1 text-neutral-400 hover:text-neutral-900 dark:hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    {items.length > 1 && (
                      <button
                        onClick={() => onRemove(item.id)}
                        title="Remove from queue"
                        aria-label="Remove from queue"
                        className="p-1 text-neutral-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
