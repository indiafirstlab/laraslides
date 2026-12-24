import { Head } from '@inertiajs/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { OpenSourceNote } from '@/components/app-chrome';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { SlidePicker } from '@/components/live/slide-picker';
import { SlideView } from '@/components/slide-view';
import { useLiveChannel } from '@/hooks/use-live-channel';
import { useNow } from '@/hooks/use-now';
import { SlideSizeContext } from '@/hooks/use-slide-size';
import { clamp, formatElapsed, SLIDE_WIDTH, slideSize } from '@/lib/slides';
import { cn } from '@/lib/utils';
import type { Deck, RemoteCommand, ScreenState } from '@/types';

const HELLO_INTERVAL = 4_000;
const SCREEN_TIMEOUT = 10_000;
const SEND_INTERVAL = 33;
const SWIPE_DISTANCE = 40;
const AXIS_DISTANCE = 8;
const SCROLL_STEP = 240;

const NOTE_SIZES = ['text-base', 'text-xl', 'text-2xl', 'text-3xl'];
const NOTE_SIZE_KEY = 'remote.note-size';

const modes = [
    { value: 'swipe', label: 'Swipe' },
    { value: 'laser', label: 'Laser' },
] as const;

type Mode = (typeof modes)[number]['value'];

function readNoteSize(): number {
    if (typeof window === 'undefined') {
        return 1;
    }

    const stored = Number(window.localStorage.getItem(NOTE_SIZE_KEY) ?? 1);

    return clamp(
        Number.isInteger(stored) ? stored : 1,
        0,
        NOTE_SIZES.length - 1,
    );
}

type Gesture = {
    startX: number;
    startY: number;
    lastY: number;
    axis: 'x' | 'y' | null;
    lastSentAt: number;
};

export default function Remote({
    presentation,
    token,
}: {
    presentation: Deck;
    token: string;
}) {
    const { slides, theme } = presentation;
    const [screen, setScreen] = useState<ScreenState & { at: number }>();
    const [mode, setMode] = useState<Mode>('swipe');
    const gesture = useRef<Gesture | null>(null);
    const previewRef = useRef<HTMLDivElement>(null);
    const slideRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLDialogElement>(null);
    const menuRef = useRef<HTMLDialogElement>(null);
    const [noteSize, setNoteSize] = useState(readNoteSize);
    const now = useNow(500);

    const { isOnline, send } = useLiveChannel(token, {
        state: (state) => setScreen({ ...state, at: Date.now() }),
    });

    const sayHello = useEffectEvent(() => send('hello', {}));

    useEffect(() => {
        if (!isOnline) {
            return;
        }

        sayHello();
        const timer = window.setInterval(() => sayHello(), HELLO_INTERVAL);

        return () => window.clearInterval(timer);
    }, [isOnline]);

    const index = clamp(screen?.index ?? 0, 0, slides.length - 1);
    const slide = slides[index];
    const next = slides[index + 1];
    const step = screen?.step ?? 0;
    const hasMoreItems = step < (screen?.steps ?? 0);
    const canGoOn = hasMoreItems || next !== undefined;
    const canGoBack = index > 0 || step > 0;
    const hasVideo =
        slide.kind === 'canvas' &&
        slide.content.elements.some(({ video }) => video);
    const isConnected =
        isOnline && screen !== undefined && now - screen.at < SCREEN_TIMEOUT;
    const canScroll = (screen?.maxScroll ?? 0) > 1;
    const elapsed = screen?.started
        ? screen.elapsed + Math.max(0, now - screen.at)
        : 0;

    const scrollTop = screen?.scrollTop ?? 0;

    useEffect(() => {
        previewRef.current?.scrollTo({ top: scrollTop });
    }, [scrollTop, index]);

    function command(message: RemoteCommand) {
        send('command', message);
    }

    /** Changes slide with a short buzz, on phones that support it. */
    function press(type: 'next' | 'previous') {
        navigator.vibrate?.(12);
        command({ type });
    }

    function changeNoteSize(by: number) {
        const size = clamp(noteSize + by, 0, NOTE_SIZES.length - 1);
        setNoteSize(size);
        window.localStorage.setItem(NOTE_SIZE_KEY, String(size));
    }

    /** Lets the slide follow the finger, without a re-render per movement. */
    function shiftSlide(distance: number) {
        if (slideRef.current) {
            slideRef.current.style.transition =
                distance === 0 ? 'transform 180ms ease-out' : 'none';
            slideRef.current.style.transform = `translateX(${distance}px)`;
        }
    }

    function pointAt(event: PointerEvent<HTMLElement>) {
        const box = slideRef.current?.getBoundingClientRect();

        if (!box) {
            return;
        }

        send('laser', {
            x: clamp((event.clientX - box.left) / box.width, 0, 1),
            y: clamp((event.clientY - box.top) / box.height, 0, 1),
        });
    }

    function startGesture(event: PointerEvent<HTMLElement>) {
        if (event.button !== 0 || gesture.current) {
            return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        gesture.current = {
            startX: event.clientX,
            startY: event.clientY,
            lastY: event.clientY,
            axis: null,
            lastSentAt: event.timeStamp,
        };

        if (mode === 'laser') {
            pointAt(event);
        }
    }

    function continueGesture(event: PointerEvent<HTMLElement>) {
        const current = gesture.current;

        if (!current) {
            return;
        }

        const isDue = event.timeStamp - current.lastSentAt >= SEND_INTERVAL;

        if (mode === 'laser') {
            if (isDue) {
                current.lastSentAt = event.timeStamp;
                pointAt(event);
            }

            return;
        }

        const deltaX = Math.abs(event.clientX - current.startX);
        const deltaY = Math.abs(event.clientY - current.startY);

        if (!current.axis && Math.max(deltaX, deltaY) > AXIS_DISTANCE) {
            current.axis = deltaX > deltaY ? 'x' : 'y';
        }

        if (current.axis === 'x') {
            const distance = event.clientX - current.startX;
            const hasTarget = distance < 0 ? canGoOn : canGoBack;
            shiftSlide(distance * (hasTarget ? 0.6 : 0.12));
        }

        if (current.axis === 'y' && canScroll && isDue) {
            const scale = event.currentTarget.clientWidth / SLIDE_WIDTH;
            command({
                type: 'scroll',
                by: (current.lastY - event.clientY) / scale,
            });
            current.lastY = event.clientY;
            current.lastSentAt = event.timeStamp;
        }
    }

    function endGesture(event: PointerEvent<HTMLElement>) {
        const current = gesture.current;
        gesture.current = null;

        if (!current) {
            return;
        }

        if (mode === 'laser') {
            send('laser', { x: null, y: null });

            return;
        }

        shiftSlide(0);
        const distance = event.clientX - current.startX;

        if (
            event.type === 'pointerup' &&
            current.axis === 'x' &&
            Math.abs(distance) >= SWIPE_DISTANCE
        ) {
            press(distance < 0 ? 'next' : 'previous');
        }
    }

    const gestureHint =
        mode === 'laser'
            ? 'Drag on the slide to point'
            : canScroll
              ? 'Swipe sideways to change, up to scroll'
              : 'Swipe the slide to change it';

    return (
        <SlideSizeContext value={slideSize(presentation.aspect)}>
            <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_minmax(0,1fr)_auto] overflow-hidden bg-room text-white select-none sideways:grid-cols-[46%_minmax(0,1fr)] sideways:grid-rows-[auto_minmax(0,1fr)_auto]">
                <Head title={`Remote for ${presentation.title}`} />

                <header className="flex items-center gap-3 bg-room-raised pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-2 pl-[max(1rem,env(safe-area-inset-left))] sideways:col-span-2 sideways:pb-1">
                    <div className="min-w-0 flex-1 sideways:flex sideways:items-center sideways:gap-4">
                        <h1 className="line-clamp-1 font-display text-lg leading-snug font-bold break-all">
                            {presentation.title}
                        </h1>
                        <p
                            role="status"
                            className="flex shrink-0 items-center gap-1.5 text-sm text-white/85"
                        >
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'size-2.5 rounded-full',
                                    isConnected
                                        ? 'bg-[#4ade80]'
                                        : 'animate-pulse bg-lamp motion-reduce:animate-none',
                                )}
                            />
                            {isConnected
                                ? screen.started
                                    ? 'Presenting'
                                    : 'Connected, ready to start'
                                : isOnline
                                  ? 'Waiting for the computer'
                                  : 'Connecting'}
                        </p>
                    </div>
                    {screen?.started && (
                        <p
                            role="timer"
                            aria-label="Time since you started"
                            className="font-display text-xl font-bold tabular-nums"
                        >
                            {formatElapsed(elapsed)}
                        </p>
                    )}
                    <Button
                        variant="room"
                        className="min-h-11 min-w-11 px-0"
                        aria-label="Menu"
                        onClick={() => menuRef.current?.showModal()}
                    >
                        <Icon name="menu" />
                    </Button>
                </header>

                <main className="contents">
                    <div className="flex flex-col gap-3 px-3 pt-3 sideways:row-span-2 sideways:gap-2 sideways:overflow-y-auto sideways:pt-2 sideways:pb-[max(0.5rem,env(safe-area-inset-bottom))] sideways:pl-[max(0.75rem,env(safe-area-inset-left))]">
                        {screen !== undefined && !isConnected && (
                            <p
                                role="alert"
                                className="rounded-md bg-lamp px-3 py-2 text-sm font-medium text-pretty text-room"
                            >
                                {isOnline
                                    ? 'The computer does not answer. Open the presentation there again.'
                                    : 'Connection lost. Check that this phone is on the same Wi-Fi as the computer.'}
                            </p>
                        )}

                        <div
                            role="group"
                            aria-label={gestureHint}
                            className={cn(
                                'mx-auto w-full max-w-[50dvh] touch-none overflow-hidden rounded-lg ring-2 sideways:max-w-none',
                                mode === 'laser'
                                    ? 'ring-[#ff4a40]'
                                    : 'ring-white/25',
                            )}
                            onPointerDown={startGesture}
                            onPointerMove={continueGesture}
                            onPointerUp={endGesture}
                            onPointerCancel={endGesture}
                        >
                            <div ref={slideRef} className="pointer-events-none">
                                <SlideView
                                    key={slide.id}
                                    slide={slide}
                                    theme={theme}
                                    step={step}
                                    scrollRef={previewRef}
                                />
                            </div>
                            <div
                                aria-hidden="true"
                                className="h-1.5 origin-left bg-lamp transition-transform"
                                style={{
                                    transform: `scaleX(${(index + 1) / slides.length})`,
                                }}
                            />
                        </div>

                        <p
                            aria-hidden="true"
                            className="text-center text-sm text-white/75 sideways:hidden [@media(max-height:620px)]:hidden"
                        >
                            {gestureHint}
                        </p>

                        <div className="flex items-center gap-2">
                            <div
                                role="group"
                                aria-label="What your finger does on the slide"
                                className="flex flex-1 rounded-lg bg-white/10 p-1"
                            >
                                {modes.map(({ value, label }) => (
                                    <button
                                        key={value}
                                        type="button"
                                        aria-pressed={mode === value}
                                        className={cn(
                                            'flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md font-medium focus-visible:outline-2 focus-visible:outline-white',
                                            mode === value &&
                                                'bg-white text-room',
                                        )}
                                        onClick={() => setMode(value)}
                                    >
                                        <Icon name={value} />
                                        {label}
                                    </button>
                                ))}
                            </div>
                            {canScroll && (
                                <>
                                    <Button
                                        variant="room"
                                        aria-label="Scroll slide up"
                                        className="min-h-13 min-w-13"
                                        disabled={scrollTop <= 0}
                                        onClick={() =>
                                            command({
                                                type: 'scroll',
                                                by: -SCROLL_STEP,
                                            })
                                        }
                                    >
                                        <Icon name="up" />
                                    </Button>
                                    <Button
                                        variant="room"
                                        aria-label="Scroll slide down"
                                        className="min-h-13 min-w-13"
                                        disabled={
                                            scrollTop >=
                                            (screen?.maxScroll ?? 0) - 1
                                        }
                                        onClick={() =>
                                            command({
                                                type: 'scroll',
                                                by: SCROLL_STEP,
                                            })
                                        }
                                    >
                                        <Icon name="down" />
                                    </Button>
                                </>
                            )}
                        </div>
                        {hasVideo && (
                            <Button
                                variant="room"
                                className="min-h-12"
                                disabled={!isConnected || !screen?.started}
                                onClick={() => command({ type: 'play-video' })}
                            >
                                <Icon name="play" />
                                Play or pause video
                            </Button>
                        )}
                    </div>

                    <section
                        aria-labelledby="notes-title"
                        className="mx-3 my-3 flex min-h-0 flex-col rounded-lg bg-room-raised sideways:my-2 sideways:mr-[max(0.75rem,env(safe-area-inset-right))] sideways:ml-0"
                    >
                        <div className="flex items-center justify-between py-1 pr-1 pl-4">
                            <h2 id="notes-title" className="font-medium">
                                Notes
                            </h2>
                            {slide.notes && (
                                <div className="flex">
                                    <button
                                        type="button"
                                        aria-label="Smaller notes"
                                        className="size-11 rounded-md text-sm font-medium focus-visible:outline-2 disabled:opacity-40"
                                        disabled={noteSize === 0}
                                        onClick={() => changeNoteSize(-1)}
                                    >
                                        A
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Larger notes"
                                        className="size-11 rounded-md text-2xl font-medium focus-visible:outline-2 disabled:opacity-40"
                                        disabled={
                                            noteSize === NOTE_SIZES.length - 1
                                        }
                                        onClick={() => changeNoteSize(1)}
                                    >
                                        A
                                    </button>
                                </div>
                            )}
                        </div>
                        <div
                            key={slide.id}
                            role="region"
                            aria-label="Speaker notes"
                            tabIndex={0}
                            className={cn(
                                'min-h-0 flex-1 overflow-y-auto px-4 pb-4 leading-relaxed break-words whitespace-pre-line',
                                slide.notes
                                    ? NOTE_SIZES[noteSize]
                                    : 'text-base',
                            )}
                        >
                            {slide.notes || (
                                <span className="text-white/70">
                                    No notes for this slide
                                </span>
                            )}
                        </div>
                    </section>
                </main>

                <footer className="bg-room-raised pt-3 pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] sideways:mr-[max(0.75rem,env(safe-area-inset-right))] sideways:mb-[max(0.5rem,env(safe-area-inset-bottom))] sideways:rounded-lg sideways:p-2">
                    {screen?.started ? (
                        <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_4.5rem] gap-2">
                            <Button
                                variant="room"
                                className="min-h-20 flex-col gap-1 rounded-lg px-1 sideways:min-h-16"
                                aria-label="Previous"
                                disabled={!isConnected || !canGoBack}
                                onClick={() => press('previous')}
                            >
                                <Icon name="left" />
                                Back
                            </Button>
                            <Button
                                variant="lamp"
                                aria-label={
                                    hasMoreItems ? 'Next item' : 'Next slide'
                                }
                                className="min-h-20 rounded-lg px-2 text-xl font-semibold sideways:min-h-16"
                                disabled={!isConnected || !canGoOn}
                                onClick={() => press('next')}
                            >
                                {!hasMoreItems && next && (
                                    <span className="w-1/2 max-w-24 overflow-hidden rounded-sm text-left">
                                        <SlideView
                                            key={next.id}
                                            slide={next}
                                            theme={theme}
                                        />
                                    </span>
                                )}
                                {canGoOn ? (
                                    <span className="flex items-center gap-1">
                                        {hasMoreItems ? 'Next item' : 'Next'}
                                        <Icon name="right" />
                                    </span>
                                ) : (
                                    'Last slide'
                                )}
                            </Button>
                            <Button
                                variant="room"
                                className="min-h-20 flex-col gap-1 rounded-lg px-1 tabular-nums sideways:min-h-16"
                                aria-label={`Slide ${index + 1} of ${slides.length}. Show all slides.`}
                                onClick={() => listRef.current?.showModal()}
                            >
                                <Icon name="grid" />
                                {index + 1} of {slides.length}
                            </Button>
                        </div>
                    ) : (
                        <Button
                            variant="lamp"
                            className="min-h-20 w-full rounded-lg text-xl font-semibold sideways:min-h-16"
                            disabled={!isConnected}
                            onClick={() => command({ type: 'start' })}
                        >
                            <Icon name="play" />
                            Start presentation
                        </Button>
                    )}
                </footer>

                <dialog
                    ref={menuRef}
                    aria-labelledby="menu-title"
                    className="max-h-[90dvh] w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl bg-room-raised p-5 text-white"
                >
                    <form method="dialog" className="flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-3">
                            <h2
                                id="menu-title"
                                className="min-w-0 pt-2 font-display text-xl font-bold break-words"
                            >
                                {presentation.title}
                            </h2>
                            <Button type="submit" variant="room">
                                Close
                            </Button>
                        </div>
                        {screen?.started ? (
                            <>
                                <p className="text-white/85">
                                    You have been presenting for{' '}
                                    <strong className="text-white tabular-nums">
                                        {formatElapsed(elapsed)}
                                    </strong>
                                </p>
                                <Button
                                    type="submit"
                                    variant="room"
                                    className="min-h-13 text-base"
                                    disabled={!isConnected}
                                    onClick={() =>
                                        command({ type: 'reset-timer' })
                                    }
                                >
                                    <Icon name="clock" />
                                    Restart the timer from 0:00
                                </Button>
                                <Button
                                    type="submit"
                                    variant="danger"
                                    className="min-h-13 text-base"
                                    disabled={!isConnected}
                                    onClick={() => command({ type: 'end' })}
                                >
                                    End presentation
                                </Button>
                            </>
                        ) : (
                            <p className="text-pretty text-white/85">
                                Press Start presentation when you are ready. The
                                timer starts then.
                            </p>
                        )}
                        <details>
                            <summary className="min-h-11 content-center rounded-sm focus-visible:outline-2">
                                How to use the remote
                            </summary>
                            <ul className="flex list-disc flex-col gap-2 pl-5 text-pretty text-white/85">
                                <li>
                                    Swipe the slide left or right to change it.
                                </li>
                                <li>
                                    Tap Laser, then drag on the slide to show a
                                    red dot on the big screen.
                                </li>
                                <li>
                                    If the phone’s screen turns off too soon,
                                    set a longer screen time in the phone’s
                                    settings.
                                </li>
                            </ul>
                        </details>
                        <div className="flex flex-wrap items-center justify-between gap-x-4 border-t border-white/15 pt-3 text-sm text-white/80">
                            <OpenSourceNote />
                        </div>
                    </form>
                </dialog>

                <SlidePicker
                    ref={listRef}
                    presentation={presentation}
                    index={index}
                    onPick={(target) => command({ type: 'go', index: target })}
                />
            </div>
        </SlideSizeContext>
    );
}
