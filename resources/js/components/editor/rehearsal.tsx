import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { SlideView } from '@/components/slide-view';
import { useNow } from '@/hooks/use-now';
import { buildSteps } from '@/lib/animation';
import { formatElapsed } from '@/lib/slides';
import { cn } from '@/lib/utils';
import type { Deck } from '@/types';

type Props = {
    deck: Deck;
    /** Keep the times: how long each slide was shown, by slide id. */
    onSave: (times: Record<string, number>) => void;
    onClose: () => void;
};

/**
 * Go through the slides as if presenting, and time each one. The times can be
 * kept: the presenter view compares with them, and a video export uses them.
 */
export function Rehearsal({ deck, onSave, onClose }: Props) {
    const { slides, theme } = deck;
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [index, setIndex] = useState(0);
    const [step, setStep] = useState(0);
    const [times, setTimes] = useState<number[]>(() => slides.map(() => 0));
    // When the slide on screen began counting, or null while paused.
    const [since, setSince] = useState<number | null>(() => Date.now());
    const [isDone, setIsDone] = useState(false);
    const now = useNow(250);
    const live = since === null ? 0 : Math.max(0, now - since);
    const onSlide = times[index] + live;
    const total = times.reduce((sum, time) => sum + time, 0) + live;
    const rehearsedTotal = slides.reduce(
        (sum, { content }) => sum + (content.rehearsed ?? 0),
        0,
    );

    useEffect(() => {
        dialogRef.current?.showModal();
    }, []);

    /** Add the running time to the slide on screen, and go on counting. */
    function bank(running: boolean): number[] {
        const stamp = Date.now();
        const banked =
            since === null
                ? times
                : times.map((time, number) =>
                      number === index ? time + (stamp - since) : time,
                  );
        setTimes(banked);
        setSince(running ? stamp : null);

        return banked;
    }

    function goTo(target: number, targetStep = 0) {
        bank(since !== null);
        setIndex(target);
        setStep(targetStep);
    }

    function next() {
        if (step < buildSteps(slides[index]).length) {
            setStep(step + 1);

            return;
        }

        if (index < slides.length - 1) {
            goTo(index + 1);

            return;
        }

        bank(false);
        setIsDone(true);
    }

    function previous() {
        if (step > 0) {
            setStep(step - 1);
        } else if (index > 0) {
            goTo(index - 1, buildSteps(slides[index - 1]).length);
        }
    }

    function togglePause() {
        bank(since === null);
    }

    function finish() {
        bank(false);
        setIsDone(true);
    }

    function save() {
        onSave(
            Object.fromEntries(
                slides
                    .map((slide, number) => [
                        slide.id,
                        Math.round(times[number]),
                    ])
                    .filter(([, time]) => (time as number) >= 1000),
            ),
        );
        onClose();
    }

    const handleKey = useEffectEvent((event: KeyboardEvent) => {
        if (isDone || event.metaKey || event.ctrlKey || event.altKey) {
            return;
        }

        if (
            event.key === ' ' &&
            event.target instanceof HTMLElement &&
            event.target.closest('button')
        ) {
            return;
        }

        switch (event.key) {
            case 'ArrowRight':
            case 'PageDown':
            case ' ':
                event.preventDefault();

                return next();
            case 'ArrowLeft':
            case 'PageUp':
                event.preventDefault();

                return previous();
            case 'p':
            case 'P':
                return togglePause();
        }
    });

    useEffect(() => {
        const listener = (event: KeyboardEvent) => handleKey(event);
        window.addEventListener('keydown', listener);

        return () => window.removeEventListener('keydown', listener);
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-label="Rehearse the timing"
            className="m-0 h-dvh max-h-none w-screen max-w-none bg-room text-white"
            onCancel={(event) => {
                // Escape ends the run and shows the times, as the button does.
                event.preventDefault();

                if (isDone) {
                    onClose();
                } else {
                    finish();
                }
            }}
        >
            {isDone ? (
                <div className="mx-auto flex h-full max-w-2xl flex-col gap-5 p-6 sm:p-10">
                    <h2 className="font-display text-3xl font-bold">
                        Your rehearsal took {formatElapsed(total)}
                    </h2>
                    {rehearsedTotal > 0 && (
                        <p className="text-white/80">
                            The times you kept last took{' '}
                            {formatElapsed(rehearsedTotal)}.
                        </p>
                    )}
                    <div className="min-h-0 flex-1 overflow-y-auto rounded-lg bg-room-raised">
                        <table className="w-full text-left tabular-nums">
                            <thead className="sticky top-0 bg-room-raised text-sm text-white/70">
                                <tr>
                                    <th className="px-4 py-2 font-medium">
                                        Slide
                                    </th>
                                    <th className="px-4 py-2 text-right font-medium">
                                        This time
                                    </th>
                                    <th className="px-4 py-2 text-right font-medium">
                                        Kept before
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {slides.map((slide, number) => (
                                    <tr
                                        key={slide.id}
                                        className="border-t border-white/10"
                                    >
                                        <td className="px-4 py-2">
                                            {number + 1}
                                        </td>
                                        <td className="px-4 py-2 text-right">
                                            {times[number] >= 1000
                                                ? formatElapsed(times[number])
                                                : 'Skipped'}
                                        </td>
                                        <td className="px-4 py-2 text-right text-white/70">
                                            {slide.content.rehearsed
                                                ? formatElapsed(
                                                      slide.content.rehearsed,
                                                  )
                                                : '–'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className="text-pretty text-white/80">
                        Keep these times to see them in the presenter view and
                        to time each slide in a video. Skipped slides keep their
                        old time.
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <Button
                            variant="lamp"
                            className="min-h-11"
                            onClick={save}
                        >
                            <Icon name="check" />
                            Keep these times
                        </Button>
                        <Button
                            variant="room"
                            className="min-h-11"
                            onClick={onClose}
                        >
                            Discard
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="flex h-full flex-col items-center justify-center gap-4 p-4">
                    <div
                        className="w-[min(100%,calc((100dvh-8rem)*var(--slide-ratio,16/9)))] cursor-pointer overflow-hidden rounded-md"
                        onClick={next}
                    >
                        <SlideView
                            key={slides[index].id}
                            slide={slides[index]}
                            theme={theme}
                            step={step}
                            presentationId={deck.id}
                        />
                    </div>
                    <div
                        role="toolbar"
                        aria-label="Rehearsal"
                        className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-room-raised p-2"
                    >
                        <Button
                            variant="room"
                            className="min-h-11 min-w-11"
                            aria-label="Previous"
                            disabled={index === 0 && step === 0}
                            onClick={previous}
                        >
                            <Icon name="left" />
                        </Button>
                        <Button
                            variant="lamp"
                            className="min-h-11 px-6"
                            onClick={next}
                        >
                            {index === slides.length - 1 &&
                            step >= buildSteps(slides[index]).length
                                ? 'Finish'
                                : 'Next'}
                            <Icon name="right" />
                        </Button>
                        <p
                            role="timer"
                            aria-live="off"
                            className="flex gap-4 px-3 tabular-nums"
                        >
                            <span>
                                <span className="text-sm text-white/70">
                                    Slide {index + 1}:{' '}
                                </span>
                                <span
                                    className={cn(
                                        'text-xl font-semibold',
                                        slides[index].content.rehearsed &&
                                            onSlide >
                                                slides[index].content
                                                    .rehearsed &&
                                            'text-lamp',
                                    )}
                                >
                                    {formatElapsed(onSlide)}
                                </span>
                            </span>
                            <span>
                                <span className="text-sm text-white/70">
                                    In all:{' '}
                                </span>
                                <span className="text-xl font-semibold">
                                    {formatElapsed(total)}
                                </span>
                            </span>
                        </p>
                        <Button
                            variant="room"
                            className="min-h-11"
                            aria-pressed={since === null}
                            onClick={togglePause}
                        >
                            <Icon name={since === null ? 'play' : 'timer'} />
                            {since === null ? 'Go on' : 'Pause'}
                        </Button>
                        <Button
                            variant="room"
                            className="min-h-11"
                            onClick={finish}
                        >
                            Stop
                        </Button>
                    </div>
                </div>
            )}
        </dialog>
    );
}
