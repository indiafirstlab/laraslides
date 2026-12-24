import { renderSlides } from '@/lib/render-slide';
import type { Deck, TransitionName } from '@/types';

const FRAMES_PER_SECOND = 30;
const TRANSITION = 600;

export type VideoProgress =
    | { stage: 'drawing'; done: number; total: number }
    | { stage: 'recording'; done: number; total: number };

/** The best kind of WebM that this browser can record. */
function recordingType(): string {
    return (
        ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(
            (type) => MediaRecorder.isTypeSupported(type),
        ) ?? ''
    );
}

export function canRecordVideo(): boolean {
    return (
        typeof MediaRecorder !== 'undefined' &&
        typeof HTMLCanvasElement.prototype.captureStream === 'function' &&
        recordingType() !== ''
    );
}

function ease(share: number): number {
    return share < 0.5 ? 4 * share ** 3 : 1 - (-2 * share + 2) ** 3 / 2;
}

/** Draw the change from one slide to the next, part of the way. */
function drawTransition(
    context: CanvasRenderingContext2D,
    from: HTMLCanvasElement,
    to: HTMLCanvasElement,
    transition: TransitionName | undefined,
    share: number,
) {
    const { width, height } = context.canvas;
    const eased = ease(share);
    context.globalAlpha = 1;

    switch (transition) {
        case 'push':
            context.drawImage(from, -width * eased, 0, width, height);
            context.drawImage(to, width * (1 - eased), 0, width, height);

            return;
        case 'zoom': {
            const scale = 0.7 + 0.3 * eased;
            context.drawImage(from, 0, 0, width, height);
            context.globalAlpha = eased;
            context.drawImage(
                to,
                (width * (1 - scale)) / 2,
                (height * (1 - scale)) / 2,
                width * scale,
                height * scale,
            );
            context.globalAlpha = 1;

            return;
        }
        case 'fade':
            context.drawImage(from, 0, 0, width, height);
            context.globalAlpha = eased;
            context.drawImage(to, 0, 0, width, height);
            context.globalAlpha = 1;

            return;
        default:
            context.drawImage(to, 0, 0, width, height);
    }
}

function wait(milliseconds: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

/**
 * Record the slides as a WebM video, one after the other. Each slide stays as
 * long as it took in the last rehearsal, or the given number of seconds. The
 * video is recorded as it plays, so this takes as long as the video lasts.
 */
export async function recordVideo(
    deck: Deck,
    {
        seconds,
        useRehearsal,
        scale,
        onProgress,
    }: {
        seconds: number;
        useRehearsal: boolean;
        scale: number;
        onProgress: (progress: VideoProgress) => void;
    },
): Promise<Blob> {
    const { slides } = deck;
    const pictures = await renderSlides(deck, slides, {
        scale,
        onProgress: (done) =>
            onProgress({ stage: 'drawing', done, total: slides.length }),
    });
    const canvas = document.createElement('canvas');
    canvas.width = pictures[0].width;
    canvas.height = pictures[0].height;
    const context = canvas.getContext('2d')!;
    context.drawImage(pictures[0], 0, 0);

    const stream = canvas.captureStream(FRAMES_PER_SECOND);
    const type = recordingType();
    const recorder = new MediaRecorder(stream, {
        mimeType: type,
        videoBitsPerSecond: 4_000_000,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
            chunks.push(event.data);
        }
    };
    const stopped = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
    });
    const lengths = slides.map((slide) =>
        Math.max(
            1000,
            useRehearsal && slide.content.rehearsed
                ? slide.content.rehearsed
                : seconds * 1000,
        ),
    );
    recorder.start(1000);

    // Frames are drawn on a timer, which keeps going in a tab in the back.
    const started = performance.now();
    const total = lengths.reduce((sum, length) => sum + length, 0);
    const starts = lengths.map((_, index) =>
        lengths.slice(0, index).reduce((sum, length) => sum + length, 0),
    );

    while (performance.now() - started < total) {
        const now = performance.now() - started;
        const index = starts.findLastIndex((start) => start <= now);
        const into = now - starts[index];
        const transition = slides[index].content.transition;

        if (index > 0 && transition && into < TRANSITION) {
            drawTransition(
                context,
                pictures[index - 1],
                pictures[index],
                transition,
                into / TRANSITION,
            );
        } else {
            context.drawImage(pictures[index], 0, 0);
        }

        onProgress({ stage: 'recording', done: now, total });
        await wait(1000 / FRAMES_PER_SECOND);
    }

    recorder.stop();
    stream.getTracks().forEach((track) => track.stop());
    await stopped;

    return new Blob(chunks, { type: 'video/webm' });
}
