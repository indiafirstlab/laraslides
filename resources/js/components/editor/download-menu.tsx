import { useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Button } from '@/components/button';
import { Choices } from '@/components/editor/choices';
import { Menu } from '@/components/editor/menu';
import { Icon } from '@/components/icon';
import type { VideoProgress } from '@/lib/export-video';
import { formatElapsed } from '@/lib/slides';
import { print } from '@/routes/presentations';
import { store as convertVideo } from '@/routes/presentations/video-export';
import type { Deck } from '@/types';

type Props = {
    deck: Deck;
    /** The slide that is open, for a picture of only that one. */
    slideIndex: number;
    canMakeMp4: boolean;
    onSave: () => Promise<boolean>;
};

function Choice({
    title,
    description,
    disabled,
    onClick,
}: {
    title: string;
    description: string;
    disabled?: boolean;
    onClick: () => void;
}) {
    return (
        <Button
            variant="quiet"
            className="h-auto flex-col items-start gap-0 py-2 text-left"
            disabled={disabled}
            onClick={onClick}
        >
            {title}
            <span className="font-normal text-muted">{description}</span>
        </Button>
    );
}

export function DownloadMenu({ deck, slideIndex, canMakeMp4, onSave }: Props) {
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const videoRef = useRef<HTMLDialogElement>(null);

    async function run(
        label: string,
        close: () => void,
        work: () => Promise<void>,
    ) {
        setBusy(label);
        setError(null);

        try {
            await work();
            close();
        } catch {
            setError(`${label} could not be made. Try again.`);
        } finally {
            setBusy(null);
        }
    }

    async function downloadPowerPoint() {
        const { exportPowerPoint } = await import('@/lib/export-pptx');
        await exportPowerPoint(deck);
    }

    async function downloadPicture() {
        const { canvasToBlob, fileName, renderSlides, saveFile } =
            await import('@/lib/render-slide');
        const [picture] = await renderSlides(deck, [deck.slides[slideIndex]], {
            scale: 2,
        });
        saveFile(
            await canvasToBlob(picture),
            fileName(`${deck.title} ${slideIndex + 1}`, 'png'),
        );
    }

    async function downloadPictures() {
        const [
            { canvasToBlob, fileName, renderSlides, saveFile },
            { default: JSZip },
        ] = await Promise.all([import('@/lib/render-slide'), import('jszip')]);
        const pictures = await renderSlides(deck, deck.slides, { scale: 2 });
        const zip = new JSZip();
        const digits = String(pictures.length).length;

        for (const [index, picture] of pictures.entries()) {
            zip.file(
                `${String(index + 1).padStart(digits, '0')}.png`,
                await canvasToBlob(picture),
            );
        }

        saveFile(
            await zip.generateAsync({ type: 'blob' }),
            fileName(deck.title, 'zip'),
        );
    }

    async function openPdf(close: () => void) {
        // Opened before waiting, or the browser blocks it as a pop-up.
        const tab = window.open('', '_blank');

        if (await onSave()) {
            tab?.location.assign(print.url(deck.id));
            close();
        } else {
            tab?.close();
            setError('Your latest changes are not saved. Try again.');
        }
    }

    return (
        <>
            <Menu
                variant="room"
                name="Download"
                disabled={deck.slides.length === 0}
                label={
                    <>
                        <Icon name="download" />
                        <span className="max-xl:sr-only">Download</span>
                    </>
                }
            >
                {(close) => (
                    <div className="flex w-72 flex-col gap-1">
                        <Choice
                            title={
                                busy === 'The PowerPoint file'
                                    ? 'Making your file'
                                    : 'PowerPoint (.pptx)'
                            }
                            description="Text, tables and charts can be edited"
                            disabled={busy !== null}
                            onClick={() =>
                                void run(
                                    'The PowerPoint file',
                                    close,
                                    downloadPowerPoint,
                                )
                            }
                        />
                        <Choice
                            title="PDF"
                            description="Looks exactly like your slides"
                            onClick={() => void openPdf(close)}
                        />
                        <Choice
                            title={
                                busy === 'The picture'
                                    ? 'Making the picture'
                                    : 'Picture of this slide (PNG)'
                            }
                            description="For a website, a chat or a document"
                            disabled={busy !== null}
                            onClick={() =>
                                void run('The picture', close, downloadPicture)
                            }
                        />
                        <Choice
                            title={
                                busy === 'The pictures'
                                    ? 'Making the pictures'
                                    : 'Pictures of all slides (ZIP)'
                            }
                            description="One PNG file for each slide"
                            disabled={busy !== null}
                            onClick={() =>
                                void run(
                                    'The pictures',
                                    close,
                                    downloadPictures,
                                )
                            }
                        />
                        <Choice
                            title="Video"
                            description="The slides one after the other"
                            disabled={busy !== null}
                            onClick={() => {
                                close();
                                videoRef.current?.showModal();
                            }}
                        />
                        {error && (
                            <p role="alert" className="px-3 py-2 text-danger">
                                {error}
                            </p>
                        )}
                    </div>
                )}
            </Menu>
            <VideoDialog ref={videoRef} deck={deck} canMakeMp4={canMakeMp4} />
        </>
    );
}

function VideoDialog({
    ref,
    deck,
    canMakeMp4,
}: {
    ref: RefObject<HTMLDialogElement | null>;
    deck: Deck;
    canMakeMp4: boolean;
}) {
    const hasRehearsal = deck.slides.some(({ content }) => content.rehearsed);
    const [seconds, setSeconds] = useState(5);
    const [useRehearsal, setUseRehearsal] = useState(hasRehearsal);
    const [quality, setQuality] = useState<'1' | '1.5'>('1.5');
    const [format, setFormat] = useState<'webm' | 'mp4'>(
        canMakeMp4 ? 'mp4' : 'webm',
    );
    const [progress, setProgress] = useState<VideoProgress | null>(null);
    const [isConverting, setIsConverting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const isBusy = progress !== null || isConverting;
    const length = deck.slides.reduce(
        (sum, { content }) =>
            sum +
            Math.max(
                1000,
                useRehearsal && content.rehearsed
                    ? content.rehearsed
                    : seconds * 1000,
            ),
        0,
    );

    async function make() {
        setError(null);
        const [{ canRecordVideo, recordVideo }, { fileName, saveFile }] =
            await Promise.all([
                import('@/lib/export-video'),
                import('@/lib/render-slide'),
            ]);

        if (!canRecordVideo()) {
            setError(
                'This browser cannot record videos. Try Chrome, Edge or Firefox.',
            );

            return;
        }

        try {
            const webm = await recordVideo(deck, {
                seconds,
                useRehearsal,
                scale: Number(quality),
                onProgress: setProgress,
            });
            setProgress(null);

            if (format === 'webm') {
                saveFile(webm, fileName(deck.title, 'webm'));
                ref.current?.close();

                return;
            }

            setIsConverting(true);
            const response = await fetch(convertVideo.url(deck.id), {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN':
                        document.querySelector<HTMLMetaElement>(
                            'meta[name="csrf-token"]',
                        )?.content ?? '',
                    Accept: 'application/json',
                },
                body: (() => {
                    const form = new FormData();
                    form.append(
                        'video',
                        new File([webm], 'slides.webm', { type: 'video/webm' }),
                    );

                    return form;
                })(),
            });

            if (!response.ok) {
                const body = (await response.json().catch(() => null)) as {
                    errors?: { video?: string[] };
                } | null;
                setError(
                    body?.errors?.video?.[0] ??
                        'The MP4 file could not be made. The WebM video is downloaded instead.',
                );
                saveFile(webm, fileName(deck.title, 'webm'));

                return;
            }

            saveFile(await response.blob(), fileName(deck.title, 'mp4'));
            ref.current?.close();
        } catch {
            setError('The video could not be made. Try again.');
        } finally {
            setProgress(null);
            setIsConverting(false);
        }
    }

    return (
        <dialog
            ref={ref}
            aria-labelledby="video-title"
            className="w-[min(30rem,calc(100vw-2rem))] rounded-xl bg-mount p-6 text-ink"
            onCancel={(event) => {
                if (isBusy) {
                    event.preventDefault();
                }
            }}
        >
            <h2 id="video-title" className="font-display text-2xl font-bold">
                Make a video
            </h2>
            <div className="mt-4 flex flex-col gap-4">
                {hasRehearsal && (
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            className="size-4 accent-cobalt"
                            checked={useRehearsal}
                            disabled={isBusy}
                            onChange={(event) =>
                                setUseRehearsal(event.target.checked)
                            }
                        />
                        Show each slide as long as in your last rehearsal
                    </label>
                )}
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                    {useRehearsal
                        ? `Slides you did not rehearse: ${seconds} seconds`
                        : `Each slide: ${seconds} seconds`}
                    <input
                        type="range"
                        className="accent-cobalt"
                        min={2}
                        max={30}
                        value={seconds}
                        disabled={isBusy}
                        onChange={(event) =>
                            setSeconds(Number(event.target.value))
                        }
                    />
                </label>
                <Choices
                    label="Size"
                    value={quality}
                    options={[
                        { value: '1', label: 'Small (1280 wide)' },
                        { value: '1.5', label: 'Large (1920 wide)' },
                    ]}
                    onChange={(value) => !isBusy && setQuality(value)}
                />
                <Choices
                    label="File"
                    value={format}
                    options={
                        [
                            { value: 'mp4', label: 'MP4' },
                            { value: 'webm', label: 'WebM' },
                        ].filter(
                            ({ value }) => canMakeMp4 || value === 'webm',
                        ) as {
                            value: 'mp4' | 'webm';
                            label: string;
                        }[]
                    }
                    onChange={(value) => !isBusy && setFormat(value)}
                />
                <p className="text-sm text-pretty text-muted">
                    {canMakeMp4
                        ? 'MP4 plays almost everywhere, also in PowerPoint. '
                        : 'Install ffmpeg on this computer to make MP4 videos as well. '}
                    The video is recorded while it plays, so it takes{' '}
                    {formatElapsed(length)}. Keep this tab open. Animations
                    inside slides are not included; slide transitions are.
                </p>
                {progress && (
                    <div role="status" className="flex flex-col gap-1 text-sm">
                        {progress.stage === 'drawing'
                            ? `Drawing slide ${progress.done} of ${progress.total}`
                            : `Recording ${formatElapsed(progress.done)} of ${formatElapsed(progress.total)}`}
                        <progress
                            className="w-full accent-cobalt"
                            value={progress.done}
                            max={progress.total}
                        />
                    </div>
                )}
                {isConverting && (
                    <p role="status" className="text-sm">
                        Turning the video into an MP4 file
                    </p>
                )}
                {error && (
                    <p role="alert" className="text-sm text-danger">
                        {error}
                    </p>
                )}
            </div>
            <div className="mt-6 flex justify-end gap-2">
                <Button
                    variant="secondary"
                    disabled={isBusy}
                    onClick={() => ref.current?.close()}
                >
                    Close
                </Button>
                <Button disabled={isBusy} onClick={() => void make()}>
                    <Icon name="film" />
                    {isBusy ? 'Making the video' : 'Make video'}
                </Button>
            </div>
        </dialog>
    );
}
