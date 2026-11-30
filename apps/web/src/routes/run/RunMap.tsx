import { useEffect, useRef, type KeyboardEvent } from 'react';
import { reachable, type RunState } from '@sushi/shared';
import { NODE_NAMES } from '../../components/run/nodeNames';
import { Card } from '../../components/ui/Card';

export interface RunMapProps {
  run: RunState;
  onChoose: (node: number) => void;
}

const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
};

/** This act's floors, the boss on top. Arrow keys move between the nodes. */
export function RunMap({ run, onChoose }: RunMapProps) {
  const floors = run.map[run.act - 1] ?? [];
  const open = new Set(reachable(run));
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const first = [...open][0] ?? 0;

  useEffect(() => {
    buttons.current.get(`${run.floor}-${first}`)?.focus();
  }, [run.floor, run.act, first]);

  function move(e: KeyboardEvent, floor: number, node: number) {
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    // up is towards the boss
    const nextFloor = Math.min(floors.length, Math.max(1, floor - step[0]));
    const size = floors[nextFloor - 1]?.length ?? 1;
    const nextNode = Math.min(size - 1, Math.max(0, node + step[1]));
    buttons.current.get(`${nextFloor}-${nextNode}`)?.focus();
  }

  const taken = (floor: number, node: number) =>
    run.path.some((p) => p.act === run.act && p.floor === floor && p.node === node);

  return (
    <Card className="flex flex-col-reverse gap-3" role="group" aria-label={`Act ${run.act} map`}>
      {floors.map((nodes, i) => {
        const floor = i + 1;
        return (
          <div key={floor} className="flex items-center justify-center gap-3">
            <span aria-hidden="true" className="w-6 font-mono text-sm text-muted">
              {floor}
            </span>
            {nodes.map((kind, node) => {
              const can = floor === run.floor && open.has(node);
              const visited = taken(floor, node);
              return (
                <button
                  key={node}
                  ref={(el) => {
                    if (el) buttons.current.set(`${floor}-${node}`, el);
                    else buttons.current.delete(`${floor}-${node}`);
                  }}
                  type="button"
                  // focusable even when closed, so the whole map can be read with the arrows
                  aria-disabled={!can}
                  onClick={() => can && onChoose(node)}
                  onKeyDown={(e) => move(e, floor, node)}
                  className={`min-w-28 rounded-md border-2 px-3 py-2 text-sm font-medium ${
                    can
                      ? 'border-primary bg-surface hover:bg-surface-2'
                      : visited
                        ? 'border-success bg-surface-2'
                        : 'cursor-default border-border text-muted'
                  }`}
                >
                  <span className="sr-only">Floor {floor}: </span>
                  {NODE_NAMES[kind]}
                  {visited && <span aria-label="taken"> ✓</span>}
                </button>
              );
            })}
            <span aria-hidden="true" className="w-6" />
          </div>
        );
      })}
    </Card>
  );
}
