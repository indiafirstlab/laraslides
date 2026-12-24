import { textLines } from '@/lib/slides';
import type {
    AnimationName,
    CanvasElement,
    EffectStart,
    EffectTiming,
    ExitName,
    MotionPathName,
    Slide,
} from '@/types';

export const DEFAULT_DURATION = 500;

export const entrances: { value: AnimationName; label: string }[] = [
    { value: 'fade', label: 'Fade in' },
    { value: 'rise', label: 'Rise up' },
    { value: 'zoom', label: 'Zoom in' },
    { value: 'fly-left', label: 'Fly in from the left' },
    { value: 'fly-right', label: 'Fly in from the right' },
    { value: 'drop', label: 'Drop in' },
    { value: 'wipe', label: 'Wipe' },
    { value: 'spin', label: 'Spin in' },
    { value: 'bounce', label: 'Bounce in' },
    { value: 'blur', label: 'Come into focus' },
    { value: 'pop', label: 'Pop' },
];

export const exits: { value: ExitName; label: string }[] = [
    { value: 'fade', label: 'Fade out' },
    { value: 'sink', label: 'Sink down' },
    { value: 'rise', label: 'Float away' },
    { value: 'shrink', label: 'Shrink' },
    { value: 'fly-left', label: 'Fly out to the left' },
    { value: 'fly-right', label: 'Fly out to the right' },
    { value: 'spin', label: 'Spin out' },
    { value: 'blur', label: 'Blur away' },
    { value: 'wipe', label: 'Wipe away' },
];

export const motionPaths: { value: MotionPathName; label: string }[] = [
    { value: 'line', label: 'Straight line' },
    { value: 'arc', label: 'Arc' },
    { value: 'zigzag', label: 'Zigzag' },
    { value: 'loop', label: 'Loop' },
];

export const starts: { value: EffectStart; label: string }[] = [
    { value: 'click', label: 'On click' },
    { value: 'with', label: 'With previous' },
    { value: 'after', label: 'After previous' },
];

export type EffectKind = 'enter' | 'exit' | 'motion' | 'send';

/** One effect of one item, or of one line of its text. */
export type Effect = {
    id: string;
    line: number | null;
    kind: EffectKind;
    /** The order among all effects on the slide. */
    order: number;
    start: EffectStart;
    delay: number;
    duration: number;
};

/** An effect, with the time it begins after its step started. */
export type TimedEffect = Effect & { at: number };

/** What starts the effect, with defaults filled in. */
function timed(
    timing: EffectTiming | undefined,
): Pick<Effect, 'start' | 'delay' | 'duration'> {
    return {
        start: timing?.start ?? 'click',
        delay: Math.max(0, timing?.delay ?? 0),
        duration: Math.max(50, timing?.duration ?? DEFAULT_DURATION),
    };
}

/** Every effect on the slide, in the order they play. */
export function slideEffects(elements: CanvasElement[]): Effect[] {
    const effects = elements.flatMap((element): Effect[] => {
        const found: Effect[] = [];

        if (element.animation) {
            const timing = timed(element.timing);
            const order = element.step ?? 0;

            if (element.byLine && element.text) {
                const lines = textLines(element).flatMap((text, line) =>
                    text.trim() ? [line] : [],
                );
                lines.forEach((line, index) =>
                    found.push({
                        id: element.id,
                        line,
                        kind: 'enter',
                        order: order + index / 1000,
                        ...timing,
                        // Each further line waits for its own click.
                        start: index === 0 ? timing.start : 'click',
                        delay: index === 0 ? timing.delay : 0,
                    }),
                );
            } else {
                found.push({
                    id: element.id,
                    line: null,
                    kind: 'enter',
                    order,
                    ...timing,
                });
            }
        }

        if (element.motion) {
            found.push({
                id: element.id,
                line: null,
                kind: 'motion',
                order: element.motion.step,
                ...timed(element.motion),
            });
        }

        if (element.send && element.connector) {
            found.push({
                id: element.id,
                line: null,
                kind: 'send',
                order: element.send.step,
                ...timed({ duration: 1200, ...element.send }),
            });
        }

        if (element.exit) {
            found.push({
                id: element.id,
                line: null,
                kind: 'exit',
                order: element.exit.step,
                ...timed(element.exit),
            });
        }

        return found;
    });

    return effects.toSorted((a, b) => a.order - b.order);
}

/**
 * The effects grouped by the press of Next that starts them. Effects that
 * start with or after the one before join its group. Effects before the first
 * click play as soon as the slide is shown.
 */
export function slideTimeline(slide: Slide): {
    automatic: TimedEffect[];
    steps: TimedEffect[][];
} {
    const automatic: TimedEffect[] = [];
    const steps: TimedEffect[][] = [];

    if (slide.kind !== 'canvas') {
        return { automatic, steps };
    }

    let group = automatic;
    let previous: TimedEffect | null = null;

    for (const effect of slideEffects(slide.content.elements)) {
        if (effect.start === 'click') {
            group = [];
            steps.push(group);
            previous = null;
        }

        const begins: number =
            effect.start === 'after' && previous
                ? previous.at + previous.delay + previous.duration
                : (previous?.at ?? 0);
        const item: TimedEffect = {
            ...effect,
            at: effect.start === 'click' ? 0 : begins,
        };
        group.push(item);
        previous = item;
    }

    return { automatic, steps };
}

/** The presses of Next that a slide takes before the next slide comes. */
export function buildSteps(slide: Slide): TimedEffect[][] {
    return slideTimeline(slide).steps;
}

/** How an item looks at a step of its slide while presenting. */
export type ItemState = {
    isHidden: boolean;
    /** Set while the item is coming in. */
    enter?: TimedEffect;
    /** Set while the item is going away. */
    exit?: TimedEffect;
    /** Set once the item has moved or is moving. */
    motion?: TimedEffect & { isPlaying: boolean };
    /** Set while something travels along a connector. */
    send?: TimedEffect;
};

export function itemState(
    slide: Slide,
    step: number,
    id: string,
    line: number | null,
): ItemState {
    const { automatic, steps } = slideTimeline(slide);
    const played = [automatic, ...steps.slice(0, step)];
    const current = step === 0 ? automatic : steps[step - 1];
    const all = [automatic, ...steps].flat();
    const mine = (effect: Effect, kind: EffectKind) =>
        effect.id === id &&
        effect.kind === kind &&
        (kind !== 'enter' || effect.line === line);
    const find = (groups: TimedEffect[][], kind: EffectKind) =>
        groups.flat().find((effect) => mine(effect, kind));

    const enter = all.find((effect) => mine(effect, 'enter'));
    const hasEntered = !enter || find(played, 'enter') !== undefined;
    const exit = find(played, 'exit');
    const motion = find(played, 'motion');
    const send = find(played, 'send');
    const isNew = (effect: TimedEffect | undefined) =>
        effect !== undefined && current.includes(effect);

    return {
        isHidden: !hasEntered || (exit !== undefined && !isNew(exit)),
        enter: isNew(find(played, 'enter')) ? find(played, 'enter') : undefined,
        exit: isNew(exit) ? exit : undefined,
        motion: motion && { ...motion, isPlaying: isNew(motion) },
        send: isNew(send) ? send : undefined,
    };
}

/** Points along a motion path from 0, 0 to x, y, for an animation. */
export function motionPoints(
    path: MotionPathName,
    x: number,
    y: number,
    count = 32,
): [number, number][] {
    const length = Math.hypot(x, y) || 1;
    // A unit vector at a right angle to the way the item travels.
    const [normalX, normalY] = [-y / length, x / length];
    const at = (share: number): [number, number] => {
        switch (path) {
            case 'line':
                return [x * share, y * share];
            case 'arc': {
                const bend = length * 0.35;
                const controlX = x / 2 + normalX * bend;
                const controlY = y / 2 + normalY * bend;
                const rest = 1 - share;

                return [
                    2 * rest * share * controlX + share * share * x,
                    2 * rest * share * controlY + share * share * y,
                ];
            }
            case 'zigzag': {
                const wave = Math.sin(share * Math.PI * 4) * length * 0.12;

                return [x * share + normalX * wave, y * share + normalY * wave];
            }
            case 'loop': {
                const radius = Math.min(80, length / 3);

                if (share < 0.3 || share > 0.7) {
                    const along =
                        share < 0.3 ? share / 0.6 : (share - 0.4) / 0.6;

                    return [x * along, y * along];
                }

                const angle = ((share - 0.3) / 0.4) * Math.PI * 2;
                const [middleX, middleY] = [x / 2, y / 2];

                return [
                    middleX +
                        normalX * radius * (1 - Math.cos(angle)) +
                        (x / length) * radius * Math.sin(angle),
                    middleY +
                        normalY * radius * (1 - Math.cos(angle)) +
                        (y / length) * radius * Math.sin(angle),
                ];
            }
        }
    };

    return Array.from({ length: count + 1 }, (_, index) => at(index / count));
}

/** The next free place at the end of the order of effects. */
export function nextOrder(elements: CanvasElement[]): number {
    return Math.floor(
        Math.max(0, ...slideEffects(elements).map(({ order }) => order)) + 1,
    );
}

/** An item with the order of one of its effects changed. */
export function withOrder(
    element: CanvasElement,
    kind: EffectKind,
    order: number,
): CanvasElement {
    switch (kind) {
        case 'enter':
            return { ...element, step: order };
        case 'exit':
            return element.exit
                ? { ...element, exit: { ...element.exit, step: order } }
                : element;
        case 'motion':
            return element.motion
                ? { ...element, motion: { ...element.motion, step: order } }
                : element;
        case 'send':
            return element.send
                ? { ...element, send: { ...element.send, step: order } }
                : element;
    }
}

/** The timing of one effect of an item. */
export function timingOf(
    element: CanvasElement,
    kind: EffectKind,
): EffectTiming {
    switch (kind) {
        case 'enter':
            return element.timing ?? {};
        case 'exit':
            return element.exit ?? {};
        case 'motion':
            return element.motion ?? {};
        case 'send':
            return { duration: 1200, ...element.send };
    }
}

/** An item with the timing of one of its effects changed. */
export function withTiming(
    element: CanvasElement,
    kind: EffectKind,
    timing: EffectTiming,
): CanvasElement {
    switch (kind) {
        case 'enter':
            return { ...element, timing: { ...element.timing, ...timing } };
        case 'exit':
            return element.exit
                ? { ...element, exit: { ...element.exit, ...timing } }
                : element;
        case 'motion':
            return element.motion
                ? { ...element, motion: { ...element.motion, ...timing } }
                : element;
        case 'send':
            return element.send
                ? { ...element, send: { ...element.send, ...timing } }
                : element;
    }
}

/** One row for each effect of each item; the lines of a text share one. */
export function effectRows(elements: CanvasElement[]): Effect[] {
    return slideEffects(elements).filter(
        (effect, index, all) =>
            all.findIndex(
                (other) => other.id === effect.id && other.kind === effect.kind,
            ) === index,
    );
}

/** Move an effect one place earlier or later, then number them all again. */
export function moveEffect(
    elements: CanvasElement[],
    index: number,
    by: -1 | 1,
): CanvasElement[] {
    const rows = effectRows(elements);
    const target = index + by;

    if (target < 0 || target >= rows.length) {
        return elements;
    }

    return rows
        .toSpliced(index, 1)
        .toSpliced(target, 0, rows[index])
        .reduce(
            (changed, effect, position) =>
                changed.map((element) =>
                    element.id === effect.id
                        ? withOrder(element, effect.kind, position + 1)
                        : element,
                ),
            elements,
        );
}
