import { Head } from '@inertiajs/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import {
    QuestionBanner,
    QuestionsPanel,
} from '@/components/live/questions-panel';
import { SetupPanel } from '@/components/live/setup-panel';
import { SlidePicker } from '@/components/live/slide-picker';
import {
    AudienceLinkContext,
    PollResultsContext,
} from '@/components/slide-element';
import { SlideView } from '@/components/slide-view';
import { useAudienceChannel } from '@/hooks/use-audience-channel';
import { useLiveChannel } from '@/hooks/use-live-channel';
import { usePresenterChannel } from '@/hooks/use-presenter-channel';
import { SlideSizeContext, useSlideSize } from '@/hooks/use-slide-size';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { buildSteps } from '@/lib/animation';
import { clamp, slideSize } from '@/lib/slides';
import { cn } from '@/lib/utils';
import { openPresenterView, pollOn, setOpenPoll } from '@/lib/audience';
import type {
    AudienceQuestion,
    AudienceState,
    Deck,
    LaserPoint,
    PresenterCommand,
} from '@/types';

/** The phone says hello every 4 seconds; after this long it is gone. */
const PHONE_TIMEOUT = 10_000;
const LASER_TIMEOUT = 2_000;
const CONTROLS_TIMEOUT = 3_000;

type Progress = { index: number; step: number; startedAt: number | null };

function readProgress(token: string, slideCount: number): Progress {
    const fresh = { index: 0, step: 0, startedAt: null };

    if (typeof window === 'undefined') {
        return fresh;
    }

    try {
        const stored = window.sessionStorage.getItem(`live.${token}`);
        const progress = stored ? (JSON.parse(stored) as Progress) : fresh;

        return {
            startedAt: progress.startedAt,
            step: progress.step ?? 0,
            index: clamp(progress.index, 0, slideCount - 1),
        };
    } catch {
        return fresh;
    }
}

/** Full screen is a bonus: present in the window if the browser refuses. */
function enterFullScreen() {
    document.documentElement.requestFullscreen?.().catch(() => undefined);
}

function leaveFullScreen() {
    if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => undefined);
    }
}

type Props = {
    presentation: Deck;
    token: string;
    audienceToken: string;
    isCodeUsed: boolean;
    remoteUrls: string[];
    audienceUrls: string[];
    audience: AudienceState;
};

export default function Screen(props: Props) {
    const size = slideSize(props.presentation.aspect);

    // A new code starts a new session, with a fresh position and timer.
    return (
        <SlideSizeContext value={size}>
            <LiveScreen key={props.token} {...props} />
        </SlideSizeContext>
    );
}

function LiveScreen({
    presentation,
    token,
    audienceToken,
    isCodeUsed,
    remoteUrls,
    audienceUrls,
    audience,
}: Props) {
    const { slides, theme } = presentation;
    const size = useSlideSize();
    const [progress, setProgress] = useState(() =>
        readProgress(token, slides.length),
    );
    const [isPanelOpen, setIsPanelOpen] = useState(progress.startedAt === null);
    const [hasPhone, setHasPhone] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLDialogElement>(null);
    const laserRef = useRef<HTMLDivElement>(null);
    const phoneTimer = useRef<number | undefined>(undefined);
    const laserTimer = useRef<number | undefined>(undefined);
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [hasControls, setHasControls] = useState(false);
    const controlsTimer = useRef<number | undefined>(undefined);
    const questionsRef = useRef<HTMLDialogElement>(null);
    const [shownQuestion, setShownQuestion] = useState<AudienceQuestion | null>(
        null,
    );
    const { index, step, startedAt } = progress;
    const openQuestions = audience.questions.filter(
        ({ isHidden, isAnswered }) => !isHidden && !isAnswered,
    ).length;

    useAudienceChannel(audienceToken, ['audience']);

    const presenterChannel = usePresenterChannel(token, {
        hello: sendState,
        command: run,
    });
    const steps = buildSteps(slides[index]).length;
    const isAtEnd = index === slides.length - 1 && step >= steps;

    useWakeLock(startedAt !== null && !isPanelOpen);

    const { isOnline, send } = useLiveChannel(token, {
        hello: () => {
            setHasPhone(true);
            window.clearTimeout(phoneTimer.current);
            phoneTimer.current = window.setTimeout(
                () => setHasPhone(false),
                PHONE_TIMEOUT,
            );
            sendState();
        },
        command: run,
        laser: pointLaser,
    });

    function sendState() {
        const scroller = scrollRef.current;

        const state = {
            index,
            step,
            steps,
            started: startedAt !== null,
            elapsed: startedAt === null ? 0 : Date.now() - startedAt,
            scrollTop: scroller?.scrollTop ?? 0,
            maxScroll: scroller
                ? scroller.scrollHeight - scroller.clientHeight
                : 0,
        };

        send('state', state);
        presenterChannel.send('state', {
            ...state,
            startedAt,
            shownQuestion: shownQuestion?.id ?? null,
        });
    }

    function start() {
        setIsPanelOpen(false);
        // Show once where the buttons are.
        showControls();
        setProgress((current) => ({
            ...current,
            startedAt: current.startedAt ?? Date.now(),
        }));
    }

    function end() {
        setOpenPoll(presentation.id, audience, null);
        setShownQuestion(null);
        leaveFullScreen();
        listRef.current?.close();
        setIsPanelOpen(true);
        setProgress({ index: 0, step: 0, startedAt: null });
    }

    /** Change what is shown, with the effect of the slide that comes in. */
    function advance(update: (current: Progress) => Progress) {
        const target = update(progress);
        const transition = slides[target.index].content.transition;
        const isCalm = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;

        if (
            target.index === index ||
            !transition ||
            isCalm ||
            !document.startViewTransition
        ) {
            setProgress(update);

            return;
        }

        const { dataset, style } = document.documentElement;
        dataset.transition = transition;
        style.setProperty(
            '--slide-direction',
            target.index > index ? '1' : '-1',
        );
        document.startViewTransition(() =>
            flushSync(() => setProgress(update)),
        );
    }

    function next() {
        if (isAtEnd) {
            showControls();

            return;
        }

        advance((current) => {
            if (current.step < buildSteps(slides[current.index]).length) {
                return { ...current, step: current.step + 1 };
            }

            return current.index < slides.length - 1
                ? { ...current, index: current.index + 1, step: 0 }
                : current;
        });
    }

    function previous() {
        advance((current) => {
            if (current.step > 0) {
                return { ...current, step: current.step - 1 };
            }

            const before = current.index - 1;

            return before >= 0
                ? {
                      ...current,
                      index: before,
                      step: buildSteps(slides[before]).length,
                  }
                : current;
        });
    }

    function jumpTo(target: number) {
        advance((current) => ({
            ...current,
            index: clamp(target, 0, slides.length - 1),
            step: 0,
        }));
    }

    function toggleVideo() {
        const video = scrollRef.current?.querySelector('video');

        if (!video?.paused) {
            video?.pause();

            return;
        }

        video.play().catch(() => {
            // Browsers refuse sound until this page itself has been clicked.
            video.muted = true;
            void video.play();
        });
    }

    function scrollBy(distance: number) {
        scrollRef.current?.scrollBy({ top: distance });
        sendState();
    }

    function run(command: PresenterCommand) {
        switch (command.type) {
            case 'show-question':
                return setShownQuestion(command.question);
            case 'start':
                return start();
            case 'next':
                return next();
            case 'previous':
                return previous();
            case 'go':
                return jumpTo(command.index);
            case 'play-video':
                return toggleVideo();
            case 'scroll':
                return scrollBy(command.by);
            case 'reset-timer':
                return setProgress((current) => ({
                    ...current,
                    startedAt: Date.now(),
                }));
            case 'end':
                return end();
        }
    }

    /** Moves the dot directly, because it changes too often for a re-render. */
    function pointLaser(point: LaserPoint) {
        const laser = laserRef.current;

        if (!laser) {
            return;
        }

        window.clearTimeout(laserTimer.current);

        if (point.x === null) {
            laser.style.opacity = '0';

            return;
        }

        laser.style.left = `${point.x * 100}%`;
        laser.style.top = `${point.y * 100}%`;
        laser.style.opacity = '1';
        laserTimer.current = window.setTimeout(() => {
            laser.style.opacity = '0';
        }, LASER_TIMEOUT);
    }

    const publishState = useEffectEvent(sendState);

    useEffect(() => {
        window.sessionStorage.setItem(
            `live.${token}`,
            JSON.stringify({ index, step, startedAt }),
        );
        publishState();
    }, [token, index, step, startedAt, isOnline, shownQuestion]);

    const syncPoll = useEffectEvent(() => {
        if (startedAt !== null && !isPanelOpen) {
            setOpenPoll(presentation.id, audience, pollOn(slides[index]));
        }
    });

    // The audience votes in the poll that is on the screen.
    useEffect(() => syncPoll(), [index, startedAt, isPanelOpen]);

    // A question that was hidden or answered elsewhere leaves the screen.
    useEffect(() => {
        if (
            shownQuestion &&
            !audience.questions.some(
                ({ id, isHidden }) => id === shownQuestion.id && !isHidden,
            )
        ) {
            setShownQuestion(null);
        }
    }, [audience.questions, shownQuestion]);

    const handleKey = useEffectEvent((event: KeyboardEvent) => {
        if (
            event.metaKey ||
            event.ctrlKey ||
            event.altKey ||
            listRef.current?.open ||
            questionsRef.current?.open
        ) {
            return;
        }

        if (event.key.toLowerCase() === 'q') {
            if (isPanelOpen && startedAt !== null) {
                start();
            } else {
                setIsPanelOpen(true);
            }

            return;
        }

        if (isPanelOpen) {
            return;
        }

        // Space and arrows belong to a button that has the keyboard focus.
        if (
            event.key === ' ' &&
            event.target instanceof HTMLElement &&
            event.target.closest('button, a, video')
        ) {
            return;
        }

        switch (event.key) {
            case 'f':
            case 'F':
                return toggleFullScreen();
            case 'g':
            case 'G':
                return listRef.current?.showModal();
            case 'p':
            case 'P':
                return openPresenterView(presentation.id);
            case 'a':
            case 'A':
                return questionsRef.current?.showModal();
            case 'ArrowRight':
            case 'PageDown':
            case ' ':
                event.preventDefault();
                return next();
            case 'ArrowLeft':
            case 'PageUp':
                event.preventDefault();
                return previous();
            case 'ArrowDown':
                return scrollBy(120);
            case 'ArrowUp':
                return scrollBy(-120);
        }
    });

    useEffect(() => {
        const listener = (event: KeyboardEvent) => handleKey(event);
        window.addEventListener('keydown', listener);

        return () => window.removeEventListener('keydown', listener);
    }, []);

    useEffect(() => {
        const update = () => {
            setIsFullScreen(document.fullscreenElement !== null);
        };
        document.addEventListener('fullscreenchange', update);

        return () => {
            document.removeEventListener('fullscreenchange', update);
            // Other pages open without a reload, so they would stay full screen.
            leaveFullScreen();
        };
    }, []);

    function toggleFullScreen() {
        if (document.fullscreenElement) {
            leaveFullScreen();
        } else {
            enterFullScreen();
        }
    }

    function startFullScreen() {
        enterFullScreen();
        start();
    }

    function restart() {
        enterFullScreen();
        setProgress({ index: 0, step: 0, startedAt: Date.now() });
        setIsPanelOpen(false);
        showControls();
    }

    /** As in PowerPoint, a click goes on, unless it is meant for the slide. */
    function clickSlide(event: MouseEvent<HTMLElement>) {
        const { pointerType } = event.nativeEvent as PointerEvent;

        if (
            pointerType !== 'touch' &&
            !(event.target as Element).closest('a, video, iframe')
        ) {
            next();
        }
    }

    function showControls() {
        setHasControls(true);
        window.clearTimeout(controlsTimer.current);
        controlsTimer.current = window.setTimeout(
            () => setHasControls(false),
            CONTROLS_TIMEOUT,
        );
    }

    return (
        <main
            className={cn(
                'relative flex h-dvh items-center justify-center overflow-hidden bg-black',
                !hasControls && !isPanelOpen && 'cursor-none',
            )}
            style={
                {
                    '--slide-ratio': size.width / size.height,
                } as CSSProperties
            }
            onPointerMove={showControls}
            onPointerDown={showControls}
        >
            <Head title={presentation.title} />
            <div
                className="live-slide w-[min(100vw,calc(100dvh*var(--slide-ratio,16/9)))]"
                onClick={clickSlide}
                onWheel={(event) => scrollBy(event.deltaY)}
                // An image can make the slide taller once it has loaded.
                onLoadCapture={sendState}
            >
                <PollResultsContext value={audience.results}>
                    <AudienceLinkContext value={audienceUrls[0] ?? null}>
                        <SlideView
                            key={slides[index].id}
                            slide={slides[index]}
                            theme={theme}
                            scrollRef={scrollRef}
                            step={step}
                            presentationId={presentation.id}
                        >
                            <div
                                ref={laserRef}
                                aria-hidden="true"
                                className="pointer-events-none absolute size-[1.6%] -translate-1/2 rounded-full bg-[#ff2a1f] opacity-0 shadow-[0_0_18px_6px_rgb(255_42_31/0.65)]"
                                style={{ aspectRatio: 1, height: 'auto' }}
                            />
                            {shownQuestion && (
                                <QuestionBanner question={shownQuestion} />
                            )}
                        </SlideView>
                    </AudienceLinkContext>
                </PollResultsContext>
            </div>

            {!isPanelOpen && (
                <div
                    role="toolbar"
                    aria-label="Presentation controls"
                    // A mouse click must not take focus: that would keep the
                    // bar open and send the next space key to the button.
                    onMouseDown={(event) => event.preventDefault()}
                    className={cn(
                        'absolute bottom-4 flex max-w-[calc(100vw-2rem)] flex-wrap justify-center gap-1.5 rounded-xl bg-room p-2 shadow-lg transition-opacity focus-within:pointer-events-auto focus-within:opacity-100',
                        !hasControls && 'pointer-events-none opacity-0',
                    )}
                >
                    <Button
                        variant="room"
                        className="min-h-11 min-w-11"
                        aria-label="Previous slide"
                        title="Previous slide"
                        disabled={index === 0 && step === 0}
                        onClick={previous}
                    >
                        <Icon name="left" />
                    </Button>
                    <Button
                        variant="room"
                        className="min-h-11 tabular-nums"
                        aria-label={`Slide ${index + 1} of ${slides.length}. Show all slides.`}
                        title="Show all slides"
                        onClick={() => listRef.current?.showModal()}
                    >
                        <Icon name="grid" />
                        {isAtEnd
                            ? `Last slide, ${index + 1} of ${slides.length}`
                            : `${index + 1} of ${slides.length}`}
                    </Button>
                    <Button
                        variant="room"
                        className="min-h-11 min-w-11"
                        aria-label="Next slide"
                        title="Next slide"
                        disabled={isAtEnd}
                        onClick={next}
                    >
                        <Icon name="right" />
                    </Button>
                    <Button
                        variant="room"
                        className="min-h-11"
                        onClick={() => questionsRef.current?.showModal()}
                    >
                        <Icon name="question" />
                        {openQuestions > 0
                            ? `Questions (${openQuestions})`
                            : 'Questions'}
                    </Button>
                    <Button
                        variant="room"
                        className="min-h-11"
                        onClick={() => openPresenterView(presentation.id)}
                    >
                        <Icon name="present" />
                        Presenter view
                    </Button>
                    <Button
                        variant="room"
                        className="min-h-11"
                        onClick={() => setIsPanelOpen(true)}
                    >
                        <Icon name="phone" />
                        {hasPhone ? 'Phone connected' : 'Connect phone'}
                    </Button>
                    <Button
                        variant="room"
                        className="min-h-11"
                        onClick={toggleFullScreen}
                    >
                        <Icon name="expand" />
                        {isFullScreen ? 'Exit full screen' : 'Full screen'}
                    </Button>
                    <Button variant="lamp" className="min-h-11" onClick={end}>
                        End presentation
                    </Button>
                </div>
            )}

            <SlidePicker
                ref={listRef}
                presentation={presentation}
                index={index}
                className="max-w-5xl"
                onPick={jumpTo}
            />

            <dialog
                ref={questionsRef}
                aria-labelledby="questions-title"
                className="m-auto flex max-h-[85dvh] w-[min(36rem,calc(100vw-2rem))] flex-col gap-4 rounded-xl bg-mount p-6 text-ink not-open:hidden"
                onClick={(event) => {
                    if (event.target === event.currentTarget) {
                        event.currentTarget.close();
                    }
                }}
            >
                <div className="flex items-center justify-between gap-4">
                    <h2
                        id="questions-title"
                        className="font-display text-2xl font-bold"
                    >
                        Questions from the audience
                    </h2>
                    <Button
                        variant="secondary"
                        onClick={() => questionsRef.current?.close()}
                    >
                        Close
                    </Button>
                </div>
                <QuestionsPanel
                    presentationId={presentation.id}
                    questions={audience.questions}
                    shownQuestion={shownQuestion?.id ?? null}
                    onShow={(question) => {
                        setShownQuestion(question);
                        questionsRef.current?.close();
                    }}
                />
            </dialog>

            {isPanelOpen && (
                <SetupPanel
                    presentation={presentation}
                    index={index}
                    isStarted={startedAt !== null}
                    isOnline={isOnline}
                    hasPhone={hasPhone}
                    isCodeUsed={isCodeUsed}
                    remoteUrls={remoteUrls}
                    audienceUrl={audienceUrls[0]}
                    onStart={startFullScreen}
                    onRestart={restart}
                    onOpenPresenter={() => openPresenterView(presentation.id)}
                />
            )}
        </main>
    );
}
