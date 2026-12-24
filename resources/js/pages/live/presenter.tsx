import { Head, router } from '@inertiajs/react';
import { useEffect, useEffectEvent, useState } from 'react';
import type { CSSProperties } from 'react';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { QuestionsPanel } from '@/components/live/questions-panel';
import { PollResultsContext } from '@/components/slide-element';
import { SlideView } from '@/components/slide-view';
import { useAudienceChannel } from '@/hooks/use-audience-channel';
import { useNow } from '@/hooks/use-now';
import { usePresenterChannel } from '@/hooks/use-presenter-channel';
import { SlideSizeContext } from '@/hooks/use-slide-size';
import { buildSteps } from '@/lib/animation';
import { pollOn } from '@/lib/audience';
import { formatElapsed, slideSize } from '@/lib/slides';
import { cn } from '@/lib/utils';
import { clear as clearPoll } from '@/routes/live/poll';
import type {
    AudienceState,
    Deck,
    PresenterCommand,
    PresenterMessages,
} from '@/types';

type Props = {
    presentation: Deck;
    token: string;
    audienceToken: string;
    audience: AudienceState;
};

type ScreenState = PresenterMessages['state'];

const NOTE_SIZES = ['text-base', 'text-lg', 'text-xl', 'text-2xl', 'text-3xl'];

/** The big screen sends its state at least this often while it is open. */
const SCREEN_TIMEOUT = 6_000;

export default function Presenter(props: Props) {
    return (
        <SlideSizeContext value={slideSize(props.presentation.aspect)}>
            <PresenterView {...props} />
        </SlideSizeContext>
    );
}

function PresenterView({
    presentation,
    token,
    audienceToken,
    audience,
}: Props) {
    const { slides, theme } = presentation;
    const [screen, setScreen] = useState<ScreenState | null>(null);
    const [lastHeard, setLastHeard] = useState(0);
    const [slideStartedAt, setSlideStartedAt] = useState(() => Date.now());
    const [noteSize, setNoteSize] = useState(1);
    const [tab, setTab] = useState<'notes' | 'questions'>('notes');
    const now = useNow(1000);
    const size = slideSize(presentation.aspect);

    useAudienceChannel(audienceToken, ['audience']);

    const { send } = usePresenterChannel(token, {
        state: (state) => {
            setLastHeard(Date.now());

            if (screen?.index !== state.index) {
                setSlideStartedAt(Date.now());
            }

            setScreen(state);
        },
    });

    const sayHello = useEffectEvent(() => send('hello', {}));

    useEffect(() => {
        sayHello();
        // Ask again now and then, in case the big screen was reloaded.
        const timer = window.setInterval(sayHello, 3000);

        return () => window.clearInterval(timer);
    }, []);

    function command(message: PresenterCommand) {
        send('command', message);
    }

    const handleKey = useEffectEvent((event: KeyboardEvent) => {
        if (
            event.metaKey ||
            event.ctrlKey ||
            event.altKey ||
            (event.target instanceof HTMLElement &&
                event.target.closest('input, textarea, select'))
        ) {
            return;
        }

        switch (event.key) {
            case 'ArrowRight':
            case 'PageDown':
            case ' ':
                event.preventDefault();

                return command({ type: 'next' });
            case 'ArrowLeft':
            case 'PageUp':
                event.preventDefault();

                return command({ type: 'previous' });
        }
    });

    useEffect(() => {
        const listener = (event: KeyboardEvent) => handleKey(event);
        window.addEventListener('keydown', listener);

        return () => window.removeEventListener('keydown', listener);
    }, []);

    const isConnected = screen !== null && now - lastHeard < SCREEN_TIMEOUT;
    const index = screen?.index ?? 0;
    const step = screen?.step ?? 0;
    const slide = slides[index];
    const steps = buildSteps(slide).length;
    // The next thing the audience sees: more of this slide, or the next one.
    const upcoming =
        step < steps
            ? { slide, step: step + 1, label: 'Next on this slide' }
            : index < slides.length - 1
              ? { slide: slides[index + 1], step: 0, label: 'Next slide' }
              : null;
    const elapsed =
        screen?.startedAt != null ? Math.max(0, now - screen.startedAt) : 0;
    const onSlide = screen?.started ? Math.max(0, now - slideStartedAt) : 0;
    const rehearsed = slide.content.rehearsed;
    const rehearsedTotal = slides.reduce(
        (sum, { content }) => sum + (content.rehearsed ?? 0),
        0,
    );
    const pollId = pollOn(slide);
    const openQuestions = audience.questions.filter(
        ({ isHidden, isAnswered }) => !isHidden && !isAnswered,
    ).length;

    return (
        <main
            className="grid h-dvh grid-rows-[auto_minmax(0,1fr)_auto] gap-4 bg-room p-4 text-white"
            style={
                { '--slide-ratio': size.width / size.height } as CSSProperties
            }
        >
            <Head title={`Presenter view: ${presentation.title}`} />

            <header className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <h1 className="mr-auto truncate font-display text-xl font-bold">
                    {presentation.title}
                </h1>
                <p
                    role="status"
                    className={cn(
                        'flex items-center gap-2 text-sm',
                        isConnected ? 'text-white/80' : 'text-lamp',
                    )}
                >
                    <span
                        aria-hidden="true"
                        className={cn(
                            'size-2.5 rounded-full',
                            isConnected
                                ? 'bg-[#3fb950]'
                                : 'animate-pulse bg-lamp',
                        )}
                    />
                    {isConnected
                        ? 'Following the big screen'
                        : 'Waiting for the big screen. Keep its window open.'}
                </p>
                <dl className="flex gap-6 tabular-nums">
                    <div>
                        <dt className="text-xs text-white/70">Time</dt>
                        <dd className="text-2xl font-semibold">
                            {formatElapsed(elapsed)}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-xs text-white/70">This slide</dt>
                        <dd
                            className={cn(
                                'text-2xl font-semibold',
                                rehearsed && onSlide > rehearsed && 'text-lamp',
                            )}
                        >
                            {formatElapsed(onSlide)}
                            {rehearsed ? (
                                <span className="text-sm font-normal text-white/70">
                                    {' '}
                                    of {formatElapsed(rehearsed)}
                                </span>
                            ) : null}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-xs text-white/70">Clock</dt>
                        <dd className="text-2xl font-semibold">
                            {new Date(now).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                            })}
                        </dd>
                    </div>
                </dl>
            </header>

            <div className="grid min-h-0 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <section
                    aria-label="Now on the big screen"
                    className="flex min-h-0 flex-col gap-2"
                >
                    <h2 className="text-sm text-white/70">
                        Slide {index + 1} of {slides.length}
                        {steps > 0 && ` · step ${step} of ${steps}`}
                    </h2>
                    <div className="w-full max-w-[calc((100dvh-16rem)*var(--slide-ratio))] overflow-hidden rounded-lg ring-1 ring-white/20">
                        <PollResultsContext value={audience.results}>
                            <SlideView
                                key={slide.id}
                                slide={slide}
                                theme={theme}
                                step={step}
                                presentationId={presentation.id}
                            />
                        </PollResultsContext>
                    </div>
                    {pollId && (
                        <div className="flex flex-wrap items-center gap-3 text-sm text-white/80">
                            <span>
                                {audience.activePoll === pollId
                                    ? 'The audience can vote in this poll now.'
                                    : 'This poll opens when the slide is on the big screen.'}
                            </span>
                            <Button
                                variant="room"
                                onClick={() =>
                                    router.delete(
                                        clearPoll.url({
                                            presentation: presentation.id,
                                            poll: pollId,
                                        }),
                                        {
                                            only: ['audience'],
                                            preserveScroll: true,
                                            preserveState: true,
                                        },
                                    )
                                }
                            >
                                Start the poll over
                            </Button>
                        </div>
                    )}
                </section>

                <div className="flex min-h-0 flex-col gap-4">
                    <section
                        aria-label={upcoming?.label ?? 'The end'}
                        className="flex flex-col gap-2"
                    >
                        <h2 className="text-sm text-white/70">
                            {upcoming?.label ?? 'This is the last slide'}
                        </h2>
                        {upcoming ? (
                            <div className="w-full max-w-[calc(28dvh*var(--slide-ratio))] overflow-hidden rounded-lg opacity-90 ring-1 ring-white/20">
                                <SlideView
                                    key={`${upcoming.slide.id}-${upcoming.step}`}
                                    slide={upcoming.slide}
                                    theme={theme}
                                    step={upcoming.step}
                                    presentationId={presentation.id}
                                />
                            </div>
                        ) : (
                            <div className="flex aspect-(--slide-ratio) w-full max-w-[calc(28dvh*var(--slide-ratio))] items-center justify-center rounded-lg bg-black text-white/70">
                                End of the presentation
                            </div>
                        )}
                    </section>

                    <section className="flex min-h-0 flex-1 flex-col rounded-lg bg-room-raised">
                        <div
                            role="tablist"
                            aria-label="Notes and questions"
                            className="flex items-center gap-1 border-b border-white/10 p-1.5"
                        >
                            {(['notes', 'questions'] as const).map((name) => (
                                <button
                                    key={name}
                                    type="button"
                                    role="tab"
                                    aria-selected={tab === name}
                                    className={cn(
                                        'rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-2',
                                        tab === name
                                            ? 'bg-white/15'
                                            : 'text-white/80 hover:bg-white/8',
                                    )}
                                    onClick={() => setTab(name)}
                                >
                                    {name === 'notes'
                                        ? 'Speaker notes'
                                        : openQuestions > 0
                                          ? `Questions (${openQuestions})`
                                          : 'Questions'}
                                </button>
                            ))}
                            {tab === 'notes' && slide.notes && (
                                <div className="ml-auto flex gap-1">
                                    <button
                                        type="button"
                                        aria-label="Smaller notes"
                                        className="size-8 rounded-md text-sm focus-visible:outline-2 disabled:opacity-40"
                                        disabled={noteSize === 0}
                                        onClick={() =>
                                            setNoteSize(noteSize - 1)
                                        }
                                    >
                                        A
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Larger notes"
                                        className="size-8 rounded-md text-lg focus-visible:outline-2 disabled:opacity-40"
                                        disabled={
                                            noteSize === NOTE_SIZES.length - 1
                                        }
                                        onClick={() =>
                                            setNoteSize(noteSize + 1)
                                        }
                                    >
                                        A
                                    </button>
                                </div>
                            )}
                        </div>
                        {tab === 'notes' ? (
                            <div
                                role="tabpanel"
                                tabIndex={0}
                                aria-label="Speaker notes"
                                className={cn(
                                    'min-h-0 flex-1 overflow-y-auto p-4 leading-relaxed break-words whitespace-pre-line',
                                    NOTE_SIZES[noteSize],
                                )}
                            >
                                {slide.notes || (
                                    <span className="text-base text-white/70">
                                        No notes for this slide
                                    </span>
                                )}
                            </div>
                        ) : (
                            <div
                                role="tabpanel"
                                aria-label="Questions"
                                className="flex min-h-0 flex-1 flex-col rounded-b-lg bg-mount p-3 text-ink"
                            >
                                <QuestionsPanel
                                    presentationId={presentation.id}
                                    questions={audience.questions}
                                    shownQuestion={
                                        screen?.shownQuestion ?? null
                                    }
                                    onShow={(question) =>
                                        command({
                                            type: 'show-question',
                                            question,
                                        })
                                    }
                                />
                            </div>
                        )}
                    </section>
                </div>
            </div>

            <footer className="flex flex-wrap items-center gap-2">
                <Button
                    variant="room"
                    className="min-h-12 min-w-12"
                    aria-label="Previous"
                    disabled={!isConnected}
                    onClick={() => command({ type: 'previous' })}
                >
                    <Icon name="left" />
                </Button>
                <Button
                    variant="lamp"
                    className="min-h-12 px-8"
                    disabled={!isConnected}
                    onClick={() =>
                        command({ type: screen?.started ? 'next' : 'start' })
                    }
                >
                    {screen?.started ? 'Next' : 'Start'}
                    <Icon name="right" />
                </Button>
                <label className="flex items-center gap-2 text-sm text-white/80">
                    Go to
                    <select
                        className="rounded-md bg-room-raised px-2 py-2 text-white ring-1 ring-white/20"
                        value={index}
                        disabled={!isConnected}
                        onChange={(event) =>
                            command({
                                type: 'go',
                                index: Number(event.target.value),
                            })
                        }
                    >
                        {slides.map((_, number) => (
                            <option key={number} value={number}>
                                Slide {number + 1}
                            </option>
                        ))}
                    </select>
                </label>
                <Button
                    variant="room"
                    className="min-h-12"
                    disabled={!isConnected}
                    onClick={() => command({ type: 'reset-timer' })}
                >
                    <Icon name="timer" />
                    Restart the timer
                </Button>
                {rehearsedTotal > 0 && (
                    <p className="text-sm text-white/70 tabular-nums">
                        Rehearsed: {formatElapsed(rehearsedTotal)} in all
                    </p>
                )}
                <Button
                    variant="room"
                    className="ml-auto min-h-12"
                    onClick={() => window.close()}
                >
                    Close presenter view
                </Button>
            </footer>
        </main>
    );
}
