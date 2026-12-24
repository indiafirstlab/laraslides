import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { AppFooter, AppHeader } from '@/components/app-chrome';
import { Button, buttonClass } from '@/components/button';
import { Icon } from '@/components/icon';
import { QrCode } from '@/components/qr-code';
import { SlideView } from '@/components/slide-view';
import { cn } from '@/lib/utils';
import { update as makeNewCode } from '@/routes/live';
import { edit } from '@/routes/presentations';
import type { Deck } from '@/types';

const shortcuts: { keys: string[]; label: string }[] = [
    { keys: ['→', 'Space'], label: 'Next slide' },
    { keys: ['←'], label: 'Previous slide' },
    { keys: ['↑', '↓'], label: 'Scroll a long slide' },
    { keys: ['G'], label: 'All slides' },
    { keys: ['P'], label: 'Presenter view' },
    { keys: ['A'], label: 'Audience questions' },
    { keys: ['F'], label: 'Full screen on or off' },
    { keys: ['Q'], label: 'This page' },
];

type Props = {
    presentation: Deck;
    index: number;
    isStarted: boolean;
    isOnline: boolean;
    hasPhone: boolean;
    /** Another phone may have used this code; only that one can come back. */
    isCodeUsed: boolean;
    remoteUrls: string[];
    /** The link for people in the room to vote and ask questions. */
    audienceUrl: string | undefined;
    onStart: () => void;
    onRestart: () => void;
    onOpenPresenter: () => void;
};

function Step({ number, children }: { number: number; children: ReactNode }) {
    return (
        <li className="flex items-start gap-3">
            <span
                aria-hidden="true"
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white"
            >
                {number}
            </span>
            <span className="pt-0.5 text-pretty">{children}</span>
        </li>
    );
}

/** Shown before the presentation starts, and whenever the presenter asks. */
export function SetupPanel({
    presentation,
    index,
    isStarted,
    isOnline,
    hasPhone,
    isCodeUsed,
    remoteUrls,
    audienceUrl,
    onStart,
    onRestart,
    onOpenPresenter,
}: Props) {
    const { id, title, slides, theme } = presentation;
    const [remoteUrl, setRemoteUrl] = useState<string | undefined>(
        remoteUrls[0],
    );
    const startLabel = isStarted ? 'Continue' : 'Start presentation';

    const newCode = (label: string) => (
        <Button
            variant="secondary"
            onClick={() => router.put(makeNewCode.url(id))}
        >
            {label}
        </Button>
    );

    return (
        <section
            aria-label="Get ready to present"
            className="absolute inset-0 overflow-auto bg-room text-white"
        >
            <div className="flex min-h-full flex-col">
                <AppHeader>
                    <Link href={edit.url(id)} className={buttonClass('room')}>
                        <Icon name="left" />
                        Back to editing
                    </Link>
                </AppHeader>
                <div className="mx-auto my-auto grid w-full max-w-6xl items-start gap-x-12 gap-y-10 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_23rem] xl:px-0">
                    <div className="flex flex-col gap-6">
                        <div className="flex flex-col gap-1">
                            <h1 className="font-display text-3xl leading-tight font-bold text-balance sm:text-4xl">
                                {title}
                            </h1>
                            <p className="text-lg text-white/80">
                                {isStarted
                                    ? `You are on slide ${index + 1} of ${slides.length}`
                                    : slides.length === 1
                                      ? '1 slide'
                                      : `${slides.length} slides`}
                            </p>
                        </div>

                        <button
                            type="button"
                            aria-label={`${startLabel} in full screen`}
                            className="group relative w-full max-w-[calc(46dvh*var(--slide-ratio,16/9))] min-w-0 overflow-hidden rounded-lg text-left ring-1 ring-white/25 hover:ring-2 hover:ring-lamp focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-lamp"
                            onClick={onStart}
                        >
                            <SlideView slide={slides[index]} theme={theme} />
                            <span
                                aria-hidden="true"
                                className="absolute right-4 bottom-4 flex size-14 items-center justify-center rounded-full bg-lamp text-room shadow-lg transition-transform group-hover:scale-110 motion-reduce:transition-none"
                            >
                                <Icon name="play" />
                            </span>
                        </button>

                        <div className="flex flex-wrap items-center gap-3">
                            <Button
                                variant="lamp"
                                className="min-h-14 px-7 text-lg font-semibold"
                                onClick={onStart}
                            >
                                <Icon name="play" />
                                {startLabel}
                            </Button>
                            {isStarted && (
                                <Button
                                    variant="room"
                                    className="min-h-14 px-5 text-base"
                                    onClick={onRestart}
                                >
                                    Start again from slide 1
                                </Button>
                            )}
                            <p className="text-white/80">
                                Opens in full screen. A phone is not needed.
                            </p>
                        </div>

                        <details className="group/keys max-w-xl">
                            <summary className="w-fit cursor-pointer rounded-sm py-1 text-white/80 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4">
                                Controls on this computer
                            </summary>
                            <p className="pt-2 text-white/80">
                                Click the slide to go on. Move the mouse to show
                                the buttons.
                            </p>
                            <dl className="grid gap-x-8 gap-y-2 pt-3 sm:grid-cols-2">
                                {shortcuts.map(({ keys, label }) => (
                                    <div
                                        key={label}
                                        className="flex items-center justify-between gap-3"
                                    >
                                        <dt className="text-white/80">
                                            {label}
                                        </dt>
                                        <dd className="flex gap-1">
                                            {keys.map((key) => (
                                                <kbd
                                                    key={key}
                                                    className="min-w-8 rounded-md bg-white/15 px-2 py-0.5 text-center font-sans text-sm"
                                                >
                                                    {key}
                                                </kbd>
                                            ))}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </details>

                        <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
                            <section
                                aria-labelledby="presenter-title"
                                className="flex flex-col items-start gap-3 rounded-xl bg-white/8 p-5"
                            >
                                <h2
                                    id="presenter-title"
                                    className="font-display text-lg font-bold"
                                >
                                    Presenter view
                                </h2>
                                <p className="text-pretty text-white/80">
                                    Your notes, the next slide and a timer in a
                                    second window. Put it on your laptop screen
                                    and this one on the projector.
                                </p>
                                <Button
                                    variant="room"
                                    onClick={onOpenPresenter}
                                >
                                    <Icon name="present" />
                                    Open presenter view
                                </Button>
                            </section>
                            {audienceUrl && (
                                <section
                                    aria-labelledby="audience-title"
                                    className="flex gap-4 rounded-xl bg-white/8 p-5"
                                >
                                    <div className="flex flex-col gap-2">
                                        <h2
                                            id="audience-title"
                                            className="font-display text-lg font-bold"
                                        >
                                            Polls and questions
                                        </h2>
                                        <p className="text-pretty text-white/80">
                                            People on the same Wi-Fi scan this
                                            code to vote in your polls and ask
                                            questions. They cannot change
                                            slides.
                                        </p>
                                    </div>
                                    <div className="w-28 shrink-0 self-center rounded-md bg-white p-1.5">
                                        <QrCode
                                            value={audienceUrl}
                                            label="QR code for the audience"
                                        />
                                    </div>
                                </section>
                            )}
                        </div>
                    </div>

                    <section
                        aria-labelledby="phone-title"
                        className="flex w-full max-w-md flex-col gap-4 rounded-xl bg-mount p-6 text-ink"
                    >
                        <h2
                            id="phone-title"
                            className="font-display text-xl font-bold"
                        >
                            Use your phone as the remote
                        </h2>
                        <p
                            role="status"
                            className={cn(
                                'flex items-center gap-2.5 rounded-md px-3 py-2 font-medium',
                                hasPhone
                                    ? 'bg-[#1a7f37] text-white'
                                    : 'bg-ink/8',
                            )}
                        >
                            {hasPhone ? (
                                <Icon name="check" />
                            ) : (
                                <span
                                    aria-hidden="true"
                                    className="size-2.5 animate-pulse rounded-full bg-cobalt motion-reduce:animate-none"
                                />
                            )}
                            {!isOnline
                                ? 'Getting the connection ready'
                                : hasPhone
                                  ? 'Phone connected'
                                  : 'Waiting for your phone'}
                        </p>

                        {hasPhone ? (
                            <>
                                <p className="text-pretty">
                                    You are ready. Change slides, read your
                                    notes and point with the laser from your
                                    phone.
                                </p>
                                {newCode('Use a different phone')}
                            </>
                        ) : !remoteUrl ? (
                            <>
                                <p className="text-pretty">
                                    This computer is not on a Wi-Fi network.
                                    Connect it to the same Wi-Fi as your phone,
                                    then check again.
                                </p>
                                <Button
                                    variant="secondary"
                                    onClick={() => router.reload()}
                                >
                                    Check again
                                </Button>
                            </>
                        ) : (
                            <>
                                <ol className="flex flex-col gap-2.5">
                                    <Step number={1}>
                                        Connect your phone to the same{' '}
                                        <span className="whitespace-nowrap">
                                            Wi-Fi
                                        </span>{' '}
                                        as this computer.
                                    </Step>
                                    <Step number={2}>
                                        Open the phone’s camera, point it at
                                        this code and tap the link.
                                    </Step>
                                </ol>
                                <div className="mx-auto w-full max-w-64 py-1">
                                    <QrCode value={remoteUrl} />
                                </div>
                                {isCodeUsed && (
                                    <div className="flex flex-col gap-2 rounded-md bg-lamp/25 p-3 text-sm">
                                        <p className="text-pretty">
                                            A phone has already used this code,
                                            and only that phone can come back.
                                        </p>
                                        {newCode('Use a different phone')}
                                    </div>
                                )}
                                <details className="text-sm">
                                    <summary className="w-fit cursor-pointer rounded-sm py-1 font-medium text-cobalt focus-visible:outline-2 focus-visible:outline-offset-4">
                                        Phone does not connect?
                                    </summary>
                                    <div className="flex flex-col gap-3 pt-2">
                                        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-pretty">
                                            <li>
                                                Turn off mobile data and VPN on
                                                the phone.
                                            </li>
                                            <li>
                                                Guest Wi-Fi often blocks this.
                                                Try your phone’s hotspot and
                                                connect the computer to it, then
                                                reload this page.
                                            </li>
                                            <li>
                                                If the phone says it is not
                                                allowed, make a new code.
                                            </li>
                                        </ul>
                                        {remoteUrls.length > 1 && (
                                            <label className="flex flex-col gap-1 font-medium">
                                                Try another address
                                                <select
                                                    className="field font-normal"
                                                    value={remoteUrl}
                                                    onChange={(event) =>
                                                        setRemoteUrl(
                                                            event.target.value,
                                                        )
                                                    }
                                                >
                                                    {remoteUrls.map((url) => (
                                                        <option
                                                            key={url}
                                                            value={url}
                                                        >
                                                            {
                                                                new URL(url)
                                                                    .hostname
                                                            }
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                        )}
                                        <p>
                                            The code opens this address:
                                            <span className="block break-all text-muted select-all">
                                                {remoteUrl}
                                            </span>
                                        </p>
                                        {!isCodeUsed &&
                                            newCode('Make a new code')}
                                    </div>
                                </details>
                            </>
                        )}
                    </section>
                </div>
                <AppFooter />
            </div>
        </section>
    );
}
