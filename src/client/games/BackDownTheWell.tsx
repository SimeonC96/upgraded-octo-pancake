import { LIFE_MS, WELLS, multiplier, type Verdict, type WellRunView } from '../../shared/games/backdownthewell.ts';
import { trialClient, type RunPadProps } from './trial.tsx';

const LABEL: Record<Verdict, string> = { perfect: 'Perfect!', good: 'Good', ok: 'Ok', honey: 'Honey! −1', miss: 'Missed', oops: 'Empty!' };

function RunPad({ view, move, now }: RunPadProps<WellRunView>) {
  const t = now - view.startedAt;
  const up = (w: number) => view.events.find((e) => e.well === w && e.state === 0 && e.at <= t && t < e.at + LIFE_MS);
  const mult = multiplier(view.streak);
  return (
    <div class="pad well-pad">
      <div class="row spread well-hud">
        <b>{view.score}</b>
        <span class={`well-mult m${mult}`}>×{mult}</span>
        <span class={`well-fb ${view.fb?.v ?? ''}`} key={view.fb?.n ?? 0}>
          {view.fb ? LABEL[view.fb.v] : ''}
        </span>
      </div>
      <div class="well-grid">
        {Array.from({ length: WELLS }, (_, w) => {
          const e = up(w);
          return (
            <button
              key={w}
              class="well"
              aria-label={`Well ${w + 1}`}
              onPointerDown={() => {
                move({ well: w });
                navigator.vibrate?.(8);
              }}
            >
              <span class="well-hole" />
              {e && (
                <span class="well-lady" key={e.at}>
                  <span class="well-hat" />
                  <span class="well-face">{e.honey ? '👵' : '👩'}</span>
                  {e.honey && <span class="well-honey">🍯</span>}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const BackDownTheWell = trialClient<'backdownthewell', WellRunView>('backdownthewell', RunPad);
