import type { ReactNode } from 'react';
import { Button } from '@/components/button';
import {
    effectRows,
    entrances,
    exits,
    motionPaths,
    moveEffect,
    nextOrder,
    starts,
    timingOf,
    withTiming,
} from '@/lib/animation';
import type { EffectKind } from '@/lib/animation';
import { elementLabel } from '@/lib/slides';
import type {
    AnimationName,
    CanvasElement,
    EffectStart,
    ExitName,
    MotionPathName,
} from '@/types';

const kindLabels: Record<EffectKind, string> = {
    enter: 'Comes in',
    exit: 'Goes away',
    motion: 'Moves',
    send: 'Sends along',
};

function Select<Value extends string>({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: Value | 'none';
    options: { value: Value; label: string }[];
    onChange: (value: Value | 'none') => void;
}) {
    return (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
            {label}
            <select
                className="field font-normal"
                value={value}
                onChange={(event) =>
                    onChange(event.target.value as Value | 'none')
                }
            >
                <option value="none">None</option>
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </label>
    );
}

function Seconds({
    label,
    value,
    onChange,
}: {
    label: string;
    value: number | undefined;
    onChange: (milliseconds: number) => void;
}) {
    return (
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium">
            {label}
            <input
                type="number"
                className="field py-1 font-normal"
                min={0}
                max={30}
                step={0.1}
                value={value === undefined ? '' : value / 1000}
                placeholder={label === 'Length' ? '0.5' : '0'}
                onChange={(event) =>
                    onChange(
                        Math.round(
                            Math.min(
                                Math.max(Number(event.target.value), 0),
                                30,
                            ) * 1000,
                        ),
                    )
                }
            />
        </label>
    );
}

function Timing({
    element,
    kind,
    onChange,
}: {
    element: CanvasElement;
    kind: EffectKind;
    onChange: (changes: Partial<CanvasElement>) => void;
}) {
    const timing = timingOf(element, kind);

    return (
        <div className="flex flex-col gap-2 rounded-md bg-table/60 p-2.5">
            <label className="flex items-center justify-between gap-2 text-xs font-medium">
                Starts
                <select
                    className="field w-40 py-1 font-normal"
                    value={timing.start ?? 'click'}
                    onChange={(event) =>
                        onChange(
                            withTiming(element, kind, {
                                start: event.target.value as EffectStart,
                            }),
                        )
                    }
                >
                    {starts.map((start) => (
                        <option key={start.value} value={start.value}>
                            {start.label}
                        </option>
                    ))}
                </select>
            </label>
            <div className="flex gap-2">
                <Seconds
                    label="Wait (seconds)"
                    value={timing.delay}
                    onChange={(delay) =>
                        onChange(withTiming(element, kind, { delay }))
                    }
                />
                <Seconds
                    label="Length"
                    value={timing.duration}
                    onChange={(duration) =>
                        onChange(
                            withTiming(element, kind, {
                                duration: Math.max(duration, 50),
                            }),
                        )
                    }
                />
            </div>
        </div>
    );
}

function Section({ children }: { children: ReactNode }) {
    return <div className="flex flex-col gap-2">{children}</div>;
}

/** How the selected item comes in, goes away and moves while presenting. */
export function AnimationPanel({
    element,
    elements,
    onChange,
}: {
    element: CanvasElement;
    elements: CanvasElement[];
    onChange: (changes: Partial<CanvasElement>) => void;
}) {
    const order = nextOrder(elements);

    return (
        <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 font-display text-base font-bold">
                Animation
            </legend>

            <Section>
                <Select<AnimationName>
                    label="Comes in"
                    value={element.animation ?? 'none'}
                    options={entrances}
                    onChange={(animation) =>
                        onChange(
                            animation === 'none'
                                ? {
                                      animation: undefined,
                                      step: undefined,
                                      byLine: undefined,
                                      timing: undefined,
                                  }
                                : {
                                      animation,
                                      step: element.step ?? order,
                                  },
                        )
                    }
                />
                {element.animation && (
                    <>
                        {element.text?.includes('\n') && (
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    className="size-4 accent-cobalt"
                                    checked={element.byLine ?? false}
                                    onChange={(event) =>
                                        onChange({
                                            byLine: event.target.checked,
                                        })
                                    }
                                />
                                One line at a time
                            </label>
                        )}
                        <Timing
                            element={element}
                            kind="enter"
                            onChange={onChange}
                        />
                    </>
                )}
            </Section>

            {element.type === 'connector' && (
                <Section>
                    <label className="flex items-center gap-2 text-sm font-medium">
                        <input
                            type="checkbox"
                            className="size-4 accent-cobalt"
                            checked={element.send !== undefined}
                            onChange={(event) =>
                                onChange({
                                    send: event.target.checked
                                        ? { step: order }
                                        : undefined,
                                })
                            }
                        />
                        Send something along, on a click
                    </label>
                    {element.send && (
                        <>
                            <label className="flex flex-col gap-1 text-xs font-medium">
                                Text that travels (optional)
                                <input
                                    className="field py-1 font-normal"
                                    placeholder="GET /users"
                                    maxLength={60}
                                    value={element.send.label ?? ''}
                                    onChange={(event) =>
                                        onChange({
                                            send: {
                                                ...element.send!,
                                                label:
                                                    event.target.value ||
                                                    undefined,
                                            },
                                        })
                                    }
                                />
                            </label>
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    className="size-4 accent-cobalt"
                                    checked={element.send.reverse ?? false}
                                    onChange={(event) =>
                                        onChange({
                                            send: {
                                                ...element.send!,
                                                reverse:
                                                    event.target.checked ||
                                                    undefined,
                                            },
                                        })
                                    }
                                />
                                Travel back, from the end to the start
                            </label>
                            <p className="text-xs text-muted">
                                Give each connector its own step to show a
                                request going from one part to the next. Use
                                After previous to let them run on their own.
                            </p>
                            <Timing
                                element={element}
                                kind="send"
                                onChange={onChange}
                            />
                        </>
                    )}
                </Section>
            )}

            {element.type !== 'connector' && (
                <Section>
                    <Select<MotionPathName>
                        label="Moves along"
                        value={element.motion?.path ?? 'none'}
                        options={motionPaths}
                        onChange={(path) =>
                            onChange({
                                motion:
                                    path === 'none'
                                        ? undefined
                                        : {
                                              x: 320,
                                              y: 0,
                                              step: order,
                                              ...element.motion,
                                              path,
                                          },
                            })
                        }
                    />
                    {element.motion && (
                        <>
                            <div className="flex gap-2">
                                {(['x', 'y'] as const).map((axis) => (
                                    <label
                                        key={axis}
                                        className="flex flex-1 flex-col gap-1 text-xs font-medium"
                                    >
                                        {axis === 'x'
                                            ? 'To the right (pixels)'
                                            : 'Down (pixels)'}
                                        <input
                                            type="number"
                                            className="field py-1 font-normal"
                                            step={10}
                                            value={element.motion![axis]}
                                            onChange={(event) =>
                                                onChange({
                                                    motion: {
                                                        ...element.motion!,
                                                        [axis]: Math.round(
                                                            Number(
                                                                event.target
                                                                    .value,
                                                            ) || 0,
                                                        ),
                                                    },
                                                })
                                            }
                                        />
                                    </label>
                                ))}
                            </div>
                            <p className="text-xs text-muted">
                                The dashed frame on the slide shows where it
                                ends. Use negative numbers to go left or up.
                            </p>
                            <Timing
                                element={element}
                                kind="motion"
                                onChange={onChange}
                            />
                        </>
                    )}
                </Section>
            )}

            <Section>
                <Select<ExitName>
                    label="Goes away"
                    value={element.exit?.name ?? 'none'}
                    options={exits}
                    onChange={(name) =>
                        onChange({
                            exit:
                                name === 'none'
                                    ? undefined
                                    : {
                                          step: order,
                                          ...element.exit,
                                          name,
                                      },
                        })
                    }
                />
                {element.exit && (
                    <Timing element={element} kind="exit" onChange={onChange} />
                )}
            </Section>
        </fieldset>
    );
}

/** Every effect on the slide, in the order they play, to change the order. */
export function AnimationOrder({
    elements,
    onChangeAll,
    onSelect,
}: {
    elements: CanvasElement[];
    onChangeAll: (elements: CanvasElement[]) => void;
    onSelect: (id: string) => void;
}) {
    const rows = effectRows(elements);

    if (rows.length === 0) {
        return null;
    }

    return (
        <fieldset>
            <legend className="mb-1.5 text-sm font-medium">
                Animation order
            </legend>
            <ol className="flex flex-col gap-1">
                {rows.map((effect, index) => {
                    const element = elements.find(
                        ({ id }) => id === effect.id,
                    )!;
                    const timing = timingOf(element, effect.kind);

                    return (
                        <li
                            key={`${effect.id} ${effect.kind}`}
                            className="flex items-center gap-1 rounded-md bg-table/60 py-1 pr-1 pl-2 text-sm"
                        >
                            <span className="w-5 text-xs text-muted tabular-nums">
                                {index + 1}
                            </span>
                            <button
                                type="button"
                                className="min-w-0 flex-1 truncate text-left hover:underline"
                                onClick={() => onSelect(effect.id)}
                            >
                                {kindLabels[effect.kind]}:{' '}
                                {elementLabel(element)}
                            </button>
                            <select
                                aria-label="Starts"
                                className="field w-28 py-0.5 text-xs"
                                value={timing.start ?? 'click'}
                                onChange={(event) =>
                                    onChangeAll(
                                        elements.map((item) =>
                                            item.id === element.id
                                                ? withTiming(
                                                      item,
                                                      effect.kind,
                                                      {
                                                          start: event.target
                                                              .value as EffectStart,
                                                      },
                                                  )
                                                : item,
                                        ),
                                    )
                                }
                            >
                                {starts.map((start) => (
                                    <option
                                        key={start.value}
                                        value={start.value}
                                    >
                                        {start.label}
                                    </option>
                                ))}
                            </select>
                            <Button
                                variant="quiet"
                                className="size-7 px-0"
                                aria-label="Earlier"
                                disabled={index === 0}
                                onClick={() =>
                                    onChangeAll(moveEffect(elements, index, -1))
                                }
                            >
                                ↑
                            </Button>
                            <Button
                                variant="quiet"
                                className="size-7 px-0"
                                aria-label="Later"
                                disabled={index === rows.length - 1}
                                onClick={() =>
                                    onChangeAll(moveEffect(elements, index, 1))
                                }
                            >
                                ↓
                            </Button>
                        </li>
                    );
                })}
            </ol>
        </fieldset>
    );
}
