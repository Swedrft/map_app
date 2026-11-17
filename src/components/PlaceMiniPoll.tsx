import React, { useEffect, useState } from 'react';
import { Star, ThumbsUp, CheckCircle2 } from 'lucide-react';

interface PlaceMiniPollProps {
  placeId: string;
  placeName: string;
  promptQuestion?: string;
  options?: { id: string; label: string }[];
}

interface StoredPollVote {
  rating: number | null;
  choiceId: string | null;
}

const DEFAULT_OPTIONS = [
  { id: 'architecture', label: 'Imponująca inżynieria i skala' },
  { id: 'night-view', label: 'Świetne oświetlenie nocne' },
  { id: 'visit-bucket', label: 'Chcę odwiedzić na żywo' },
];

const STORAGE_PREFIX = 'terravision-place-poll-v1:';

export const PlaceMiniPoll: React.FC<PlaceMiniPollProps> = ({
  placeId,
  placeName,
  promptQuestion = 'Co robi tu największe wrażenie?',
  options = DEFAULT_OPTIONS,
}) => {
  const [vote, setVote] = useState<StoredPollVote>({ rating: null, choiceId: null });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${placeId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredPollVote;
        setVote({
          rating: typeof parsed.rating === 'number' ? parsed.rating : null,
          choiceId: typeof parsed.choiceId === 'string' ? parsed.choiceId : null,
        });
      } else {
        setVote({ rating: null, choiceId: null });
      }
    } catch {
      setVote({ rating: null, choiceId: null });
    }
  }, [placeId]);

  const persistVote = (next: StoredPollVote) => {
    setVote(next);
    try {
      window.localStorage.setItem(`${STORAGE_PREFIX}${placeId}`, JSON.stringify(next));
    } catch {
      // Ignoruj ograniczenia localStorage w trybie prywatnym
    }
  };

  return (
    <div className="p-4 rounded-2xl bg-[#151623]/90 border border-white/15 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] uppercase tracking-[0.05em] font-semibold text-[#ffb829]">
            Mini-ankieta &amp; Ocena Miejsca
          </div>
          <div className="text-xs text-white/90 font-medium mt-0.5">{promptQuestion}</div>
        </div>
        {(vote.rating || vote.choiceId) && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#10b981]/20 border border-[#10b981]/40 text-[10px] text-[#34d399] font-semibold">
            <CheckCircle2 className="w-3 h-3" /> Zapisano
          </span>
        )}
      </div>

      {/* Ocena 1–5 gwiazdek */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span className="text-[11px] text-[#9a9a9a]">Twoja ocena dla {placeName}:</span>
        <div className="flex items-center gap-1" role="group" aria-label={`Ocena ${placeName}`}>
          {[1, 2, 3, 4, 5].map((starVal) => {
            const active = (vote.rating ?? 0) >= starVal;
            return (
              <button
                key={starVal}
                type="button"
                onClick={() => persistVote({ ...vote, rating: starVal })}
                className="p-1 rounded-md hover:bg-white/10 transition-colors"
                aria-label={`Oceń na ${starVal} na 5`}
              >
                <Star
                  className={`w-4 h-4 transition-colors ${
                    active ? 'fill-[#ffb829] text-[#ffb829]' : 'text-[#64748b]'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Opcje ankiety */}
      <div className="grid grid-cols-1 gap-1.5">
        {options.map((opt) => {
          const selected = vote.choiceId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => persistVote({ ...vote, choiceId: opt.id })}
              className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-left text-xs transition-colors border ${
                selected
                  ? 'bg-[#8052ff]/25 border-[#8052ff] text-white font-semibold'
                  : 'bg-[#0b0e18] border-white/10 text-[#cbd5e1] hover:border-white/30'
              }`}
            >
              <span className="flex items-center gap-2">
                <ThumbsUp
                  className={`w-3.5 h-3.5 ${selected ? 'text-[#ffb829]' : 'text-[#64748b]'}`}
                />
                <span>{opt.label}</span>
              </span>
              <span className="text-[10px] font-mono text-[#94a3b8]">
                {selected ? 'Wybrano' : 'Głosuj'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
