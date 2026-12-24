import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { Button } from '@/components/button';
import { Choices } from '@/components/editor/choices';
import { Icon } from '@/components/icon';
import { clamp, imageUrl } from '@/lib/slides';
import type { CanvasElement, CropFrame } from '@/types';

const MIN = 0.05;

const shapes = [
    { value: 'free', label: 'Free' },
    { value: '1', label: 'Square' },
    { value: '1.7778', label: '16:9' },
    { value: '1.3333', label: '4:3' },
    { value: '0.75', label: '3:4' },
] as const;

type Shape = (typeof shapes)[number]['value'];

type Drag = {
    mode: 'move' | { x: -1 | 0 | 1; y: -1 | 0 | 1 };
    startX: number;
    startY: number;
    original: CropFrame;
};

const corners = [
    { x: -1, y: -1 },
    { x: 1, y: -1 },
    { x: 1, y: 1 },
    { x: -1, y: 1 },
] as const;

const full: CropFrame = { x: 0, y: 0, width: 1, height: 1 };

/** Keep a frame inside the picture and at the chosen shape. */
function fitFrame(
    frame: CropFrame,
    ratio: number | null,
    pictureRatio: number,
): CropFrame {
    let { width, height } = frame;

    if (ratio) {
        // The shape on screen, turned into shares of the picture.
        const share = ratio / pictureRatio;
        height = Math.min(height, width / share);
        width = height * share;

        if (width > 1) {
            width = 1;
            height = width / share;
        }
    }

    width = clamp(width, MIN, 1);
    height = clamp(height, MIN, 1);

    return {
        width,
        height,
        x: clamp(frame.x, 0, 1 - width),
        y: clamp(frame.y, 0, 1 - height),
    };
}

/**
 * Choose the part of a picture to show. The item keeps its width and gets
 * the height that fits the chosen part.
 */
export function CropDialog({
    element,
    onChange,
}: {
    element: CanvasElement;
    onChange: (changes: Partial<CanvasElement>) => void;
}) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const areaRef = useRef<HTMLDivElement>(null);
    const drag = useRef<Drag | null>(null);
    const [frame, setFrame] = useState<CropFrame>(element.crop ?? full);
    const [shape, setShape] = useState<Shape>('free');
    const [natural, setNatural] = useState({ width: 1, height: 1 });
    const pictureRatio = natural.width / natural.height;
    const ratio = shape === 'free' ? null : Number(shape);

    function open() {
        setFrame(element.crop ?? full);
        setShape('free');
        dialogRef.current?.showModal();
    }

    function start(event: PointerEvent<HTMLElement>, mode: Drag['mode']) {
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
            mode,
            startX: event.clientX,
            startY: event.clientY,
            original: frame,
        };
    }

    function move(event: PointerEvent<HTMLElement>) {
        const current = drag.current;
        const area = areaRef.current?.getBoundingClientRect();

        if (!current || !area) {
            return;
        }

        const deltaX = (event.clientX - current.startX) / area.width;
        const deltaY = (event.clientY - current.startY) / area.height;
        const { original, mode } = current;

        if (mode === 'move') {
            setFrame(
                fitFrame(
                    {
                        ...original,
                        x: original.x + deltaX,
                        y: original.y + deltaY,
                    },
                    null,
                    pictureRatio,
                ),
            );

            return;
        }

        const right = original.x + original.width;
        const bottom = original.y + original.height;
        let width = original.width + mode.x * deltaX;
        let height = original.height + mode.y * deltaY;
        width = clamp(width, MIN, mode.x === 1 ? 1 - original.x : right);
        height = clamp(height, MIN, mode.y === 1 ? 1 - original.y : bottom);
        const sized = fitFrame(
            { x: 0, y: 0, width, height },
            ratio,
            pictureRatio,
        );

        setFrame({
            ...sized,
            x: mode.x === -1 ? right - sized.width : original.x,
            y: mode.y === -1 ? bottom - sized.height : original.y,
        });
    }

    function apply() {
        const isWhole =
            frame.x < 0.001 &&
            frame.y < 0.001 &&
            frame.width > 0.999 &&
            frame.height > 0.999;
        const shown =
            (frame.width * natural.width) / (frame.height * natural.height);

        onChange(
            isWhole
                ? { crop: undefined }
                : {
                      crop: {
                          x: Math.round(frame.x * 1000) / 1000,
                          y: Math.round(frame.y * 1000) / 1000,
                          width: Math.round(frame.width * 1000) / 1000,
                          height: Math.round(frame.height * 1000) / 1000,
                      },
                      height: Math.max(24, Math.round(element.width / shown)),
                  },
        );
        dialogRef.current?.close();
    }

    if (!element.image) {
        return null;
    }

    return (
        <>
            <Button variant="secondary" onClick={open}>
                <Icon name="crop" />
                {element.crop ? 'Change crop' : 'Crop'}
            </Button>
            <dialog
                ref={dialogRef}
                aria-labelledby="crop-title"
                className="max-h-[92dvh] w-[min(60rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-table p-6 text-ink"
            >
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
                    <h2
                        id="crop-title"
                        className="font-display text-2xl font-bold"
                    >
                        Crop the picture
                    </h2>
                    <Choices
                        label="Shape"
                        value={shape}
                        options={[...shapes]}
                        onChange={(value) => {
                            setShape(value);
                            setFrame((current) =>
                                fitFrame(
                                    current,
                                    value === 'free' ? null : Number(value),
                                    pictureRatio,
                                ),
                            );
                        }}
                    />
                </div>
                <div className="flex justify-center bg-room/90 p-4">
                    <div
                        ref={areaRef}
                        className="relative touch-none select-none"
                        onPointerMove={move}
                        onPointerUp={() => (drag.current = null)}
                        onPointerCancel={() => (drag.current = null)}
                    >
                        <img
                            src={imageUrl(element.image)}
                            alt=""
                            draggable={false}
                            className="block max-h-[60dvh] max-w-full"
                            onLoad={(event) =>
                                setNatural({
                                    width: event.currentTarget.naturalWidth,
                                    height: event.currentTarget.naturalHeight,
                                })
                            }
                        />
                        <div
                            className="absolute cursor-move shadow-[0_0_0_9999px_rgb(0_0_0/0.55)] outline-2 outline-white"
                            style={{
                                left: `${frame.x * 100}%`,
                                top: `${frame.y * 100}%`,
                                width: `${frame.width * 100}%`,
                                height: `${frame.height * 100}%`,
                            }}
                            onPointerDown={(event) => start(event, 'move')}
                        >
                            {corners.map((corner) => (
                                <span
                                    key={`${corner.x} ${corner.y}`}
                                    className="absolute size-4 -translate-1/2 rounded-full border-2 border-cobalt bg-white pointer-coarse:size-6"
                                    style={{
                                        left: `${(corner.x + 1) * 50}%`,
                                        top: `${(corner.y + 1) * 50}%`,
                                        cursor:
                                            corner.x === corner.y
                                                ? 'nwse-resize'
                                                : 'nesw-resize',
                                    }}
                                    onPointerDown={(event) =>
                                        start(event, corner)
                                    }
                                />
                            ))}
                        </div>
                    </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2 pt-4">
                    <Button variant="quiet" onClick={() => setFrame(full)}>
                        Show all of it
                    </Button>
                    <Button
                        variant="secondary"
                        onClick={() => dialogRef.current?.close()}
                    >
                        Cancel
                    </Button>
                    <Button onClick={apply}>Crop</Button>
                </div>
            </dialog>
        </>
    );
}
