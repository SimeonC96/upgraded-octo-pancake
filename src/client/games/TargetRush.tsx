import { MISS_MS, TARGETS, type TargetRunView } from '../../shared/games/targetrush.ts';
import { formatScore } from '../../shared/trial.ts';
import { trialClient, type RunPadProps } from './trial.tsx';

function RunPad({ view, move, now }: RunPadProps<TargetRunView>) {
  const t = view.target;
  return (
    <div class="pad target-pad">
      <div class="row spread target-hud">
        <b>
          {view.hit}/{TARGETS}
        </b>
        <span>{formatScore('time', now - view.startedAt + view.misses * MISS_MS)}</span>
      </div>
      {/* Tapping the background is a miss; the target stops its own tap from reaching it. */}
      <div class="arena" onPointerDown={() => move({ miss: true })}>
        {t && (
          <button
            key={view.hit}
            class="target"
            style={{ left: `${t.x}%`, top: `${t.y}%` }}
            aria-label="Target"
            onPointerDown={(e) => {
              e.stopPropagation();
              move({ hit: view.hit });
              navigator.vibrate?.(8);
            }}
          />
        )}
      </div>
    </div>
  );
}

export const TargetRush = trialClient<'targetrush', TargetRunView>('targetrush', RunPad);
