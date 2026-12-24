import type { ReactNode } from 'react';
import { Button } from '@/components/button';
import { Choices } from '@/components/editor/choices';
import { ColorPicker } from '@/components/editor/color-picker';
import { IconPicker } from '@/components/editor/icon-picker';
import type {
    CanvasElement,
    KpiData,
    PictogramData,
    PollData,
    ProgressData,
    Theme,
} from '@/types';

type Props = {
    theme: Theme;
    element: CanvasElement;
    onChange: (changes: Partial<CanvasElement>) => void;
};

export const MAX_POLL_OPTIONS = 6;

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
            {label}
            {children}
        </label>
    );
}

function Fill({ theme, element, onChange, none }: Props & { none?: string }) {
    return (
        <ColorPicker
            label="Color"
            theme={theme}
            value={
                element.fill === undefined
                    ? none
                        ? null
                        : 'accent'
                    : element.fill
            }
            none={none}
            onChange={(fill) => onChange({ fill: fill ?? undefined })}
        />
    );
}

export function ProgressPanel(props: Props) {
    const { element, onChange } = props;
    const progress: ProgressData = element.progress ?? {
        value: 0,
        style: 'bar',
    };
    const update = (changes: Partial<ProgressData>) =>
        onChange({ progress: { ...progress, ...changes } });

    return (
        <>
            <Field label={`How far: ${Math.round(progress.value)}%`}>
                <input
                    type="range"
                    className="accent-cobalt"
                    min={0}
                    max={100}
                    value={progress.value}
                    onChange={(event) =>
                        update({ value: Number(event.target.value) })
                    }
                />
            </Field>
            <Choices
                label="Style"
                value={progress.style}
                options={[
                    { value: 'bar', label: 'Bar' },
                    { value: 'ring', label: 'Ring' },
                    { value: 'steps', label: 'Steps' },
                ]}
                onChange={(style) => update({ style })}
            />
            <Field label="Label">
                <input
                    className="field font-normal"
                    maxLength={80}
                    value={progress.label ?? ''}
                    placeholder="For example: Done"
                    onChange={(event) =>
                        update({ label: event.target.value || undefined })
                    }
                />
            </Field>
            <Fill {...props} />
        </>
    );
}

export function KpiPanel(props: Props) {
    const { element, onChange } = props;
    const kpi: KpiData = element.kpi ?? { value: '', label: '' };
    const update = (changes: Partial<KpiData>) =>
        onChange({ kpi: { ...kpi, ...changes } });

    return (
        <>
            <Field label="Number">
                <input
                    className="field font-normal"
                    maxLength={24}
                    value={kpi.value}
                    placeholder="$1.2M"
                    onChange={(event) => update({ value: event.target.value })}
                />
            </Field>
            <Field label="What it is">
                <input
                    className="field font-normal"
                    maxLength={80}
                    value={kpi.label}
                    placeholder="Sales this year"
                    onChange={(event) => update({ label: event.target.value })}
                />
            </Field>
            <Field label="Change">
                <input
                    className="field font-normal"
                    maxLength={24}
                    value={kpi.change ?? ''}
                    placeholder="+12% on last year"
                    onChange={(event) =>
                        update({ change: event.target.value || undefined })
                    }
                />
            </Field>
            {kpi.change && (
                <Choices
                    label="Direction"
                    value={kpi.trend ?? 'up'}
                    options={[
                        { value: 'up', label: '▲ Up' },
                        { value: 'down', label: '▼ Down' },
                        { value: 'flat', label: '■ Same' },
                    ]}
                    onChange={(trend) => update({ trend })}
                />
            )}
            <ColorPicker
                label="Card color"
                theme={props.theme}
                value={element.fill ?? null}
                none="Light"
                onChange={(fill) =>
                    onChange({
                        fill: fill ?? undefined,
                        color: fill
                            ? fill === 'background'
                                ? 'ink'
                                : 'background'
                            : undefined,
                    })
                }
            />
        </>
    );
}

export function PictogramPanel(props: Props) {
    const { element, onChange } = props;
    const pictogram: PictogramData = element.pictogram ?? {
        icon: 'Person',
        total: 10,
        filled: 3,
    };
    const update = (changes: Partial<PictogramData>) =>
        onChange({ pictogram: { ...pictogram, ...changes } });

    return (
        <>
            <div className="flex gap-2">
                <Field label="Icons">
                    <input
                        type="number"
                        className="field w-full font-normal"
                        min={1}
                        max={100}
                        value={pictogram.total}
                        onChange={(event) => {
                            const total = Math.min(
                                Math.max(
                                    Math.round(Number(event.target.value)),
                                    1,
                                ),
                                100,
                            );
                            update({
                                total,
                                filled: Math.min(pictogram.filled, total),
                            });
                        }}
                    />
                </Field>
                <Field label="Colored in">
                    <input
                        type="number"
                        className="field w-full font-normal"
                        min={0}
                        max={pictogram.total}
                        value={pictogram.filled}
                        onChange={(event) =>
                            update({
                                filled: Math.min(
                                    Math.max(
                                        Math.round(Number(event.target.value)),
                                        0,
                                    ),
                                    pictogram.total,
                                ),
                            })
                        }
                    />
                </Field>
            </div>
            <Field label="Label">
                <input
                    className="field font-normal"
                    maxLength={60}
                    value={pictogram.label ?? ''}
                    placeholder="people use it every day"
                    onChange={(event) =>
                        update({ label: event.target.value || undefined })
                    }
                />
            </Field>
            <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Icon</legend>
                <IconPicker
                    compact
                    value={pictogram.icon}
                    onPick={(icon) => update({ icon })}
                />
            </fieldset>
            <Fill {...props} />
        </>
    );
}

export function PollPanel(props: Props) {
    const { element, onChange } = props;
    const poll: PollData = element.poll ?? { question: '', options: [] };
    const update = (changes: Partial<PollData>) =>
        onChange({ poll: { ...poll, ...changes } });

    return (
        <>
            <p className="text-sm text-pretty text-muted">
                While you present this slide, people can vote on their phones.
                They scan the code that the slide shows. The bars fill up as the
                votes come in.
            </p>
            <Field label="Question">
                <input
                    className="field font-normal"
                    maxLength={160}
                    value={poll.question}
                    onChange={(event) =>
                        update({ question: event.target.value })
                    }
                />
            </Field>
            <fieldset className="flex flex-col gap-1.5">
                <legend className="mb-1.5 text-sm font-medium">Answers</legend>
                {poll.options.map((option, index) => (
                    <div key={index} className="flex gap-1">
                        <input
                            aria-label={`Answer ${index + 1}`}
                            className="field flex-1 font-normal"
                            maxLength={80}
                            value={option}
                            onChange={(event) =>
                                update({
                                    options: poll.options.with(
                                        index,
                                        event.target.value,
                                    ),
                                })
                            }
                        />
                        <Button
                            variant="quiet"
                            aria-label={`Remove answer ${index + 1}`}
                            disabled={poll.options.length <= 2}
                            onClick={() =>
                                update({
                                    options: poll.options.toSpliced(index, 1),
                                })
                            }
                        >
                            ×
                        </Button>
                    </div>
                ))}
                <Button
                    variant="secondary"
                    className="self-start"
                    disabled={poll.options.length >= MAX_POLL_OPTIONS}
                    onClick={() =>
                        update({
                            options: [
                                ...poll.options,
                                `Answer ${poll.options.length + 1}`,
                            ],
                        })
                    }
                >
                    Add answer
                </Button>
            </fieldset>
            <Fill {...props} />
        </>
    );
}

export function AudioPanel({ element, onChange }: Props) {
    return (
        <>
            <p className="text-sm text-pretty text-muted">
                While you present, a small player shows on the slide. Make the
                item small, or hide it in the layers, to play the sound in the
                background.
            </p>
            <label className="flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    className="size-4 accent-cobalt"
                    checked={element.autoplay ?? false}
                    onChange={(event) =>
                        onChange({
                            autoplay: event.target.checked || undefined,
                        })
                    }
                />
                Play when the slide is shown
            </label>
            <label className="flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    className="size-4 accent-cobalt"
                    checked={element.loop ?? false}
                    onChange={(event) =>
                        onChange({ loop: event.target.checked || undefined })
                    }
                />
                Play again when it ends
            </label>
        </>
    );
}
