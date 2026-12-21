import type { Ref } from 'react';
import { Button } from '@/components/button';
import { SlideView } from '@/components/slide-view';
import { slideName } from '@/lib/slides';
import { cn } from '@/lib/utils';
import type { Deck } from '@/types';

type Props = {
    ref: Ref<HTMLDialogElement>;
    presentation: Deck;
    index: number;
    className?: string;
    onPick: (index: number) => void;
};

/** A window with every slide, to go straight to one of them. */
export function SlidePicker({
    ref,
    presentation,
    index,
    className,
    onPick,
}: Props) {
    const { slides, theme } = presentation;

    return (
        <dialog
            ref={ref}
            aria-labelledby="slides-title"
            className={cn(
                'max-h-[85dvh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-y-auto rounded-xl bg-room-raised p-4 text-white',
                className,
            )}
        >
            <form
                method="dialog"
                className="flex items-center justify-between pb-4"
            >
                <h2
                    id="slides-title"
                    className="font-display text-xl font-bold"
                >
                    Jump to a slide
                </h2>
                <Button type="submit" variant="room">
                    Close
                </Button>
            </form>
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {slides.map((item, position) => (
                    <li key={item.id}>
                        <button
                            type="button"
                            aria-label={slideName(item, position)}
                            aria-current={position === index || undefined}
                            className={cn(
                                'block w-full rounded-sm text-left ring-2 ring-transparent hover:ring-white/60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white',
                                position === index &&
                                    'ring-lamp hover:ring-lamp',
                            )}
                            onClick={(event) => {
                                event.currentTarget.closest('dialog')?.close();
                                onPick(position);
                            }}
                        >
                            <SlideView slide={item} theme={theme} />
                            <span className="block px-1 py-1 text-sm tabular-nums">
                                {position + 1}
                            </span>
                        </button>
                    </li>
                ))}
            </ol>
        </dialog>
    );
}
