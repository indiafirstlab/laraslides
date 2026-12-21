import { Head } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/button';
import { SlideView } from '@/components/slide-view';
import { SLIDE_HEIGHT, SLIDE_WIDTH } from '@/lib/slides';
import type { Deck } from '@/types';

/** Make slides that scroll fit on their page. */
function shrinkTallSlides(pages: HTMLElement) {
    pages.querySelectorAll<HTMLElement>('.slide > div').forEach((content) => {
        const height = content.scrollHeight;

        if (content.style.width && height > SLIDE_HEIGHT + 1) {
            const scale = SLIDE_HEIGHT / height;
            content.style.height = `${height}px`;
            content.style.transform = `translateX(${(SLIDE_WIDTH * (1 - scale)) / 2}px) scale(${scale})`;
        }
    });
}

async function isReady(pages: HTMLElement): Promise<void> {
    await document.fonts.ready;
    await Promise.allSettled(
        [...pages.querySelectorAll('img')].map((image) => image.decode()),
    );
    // Slides are scaled once their size is known.
    await new Promise((resolve) => window.setTimeout(resolve, 300));
}

/** Every slide on its own page. The browser saves this as a PDF. */
export default function PresentationPrint({
    presentation,
}: {
    presentation: Deck;
}) {
    const pagesRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let isActive = true;
        const pages = pagesRef.current!;

        void isReady(pages).then(() => {
            if (isActive) {
                shrinkTallSlides(pages);
                document.documentElement.dataset.ready = 'true';
                window.print();
            }
        });

        return () => {
            isActive = false;
        };
    }, []);

    return (
        <main className="bg-table text-ink print:bg-white">
            <Head title={presentation.title} />
            <div className="flex flex-wrap items-center gap-4 p-6 print:hidden">
                <Button onClick={() => window.print()}>Save as PDF</Button>
                <p>
                    In the window that opens, choose “Save as PDF” as the
                    printer or destination.
                </p>
            </div>
            <div
                ref={pagesRef}
                className="flex flex-col gap-6 px-6 pb-6 print:block print:p-0"
            >
                {presentation.slides.map((slide) => (
                    <div
                        key={slide.id}
                        className="print-page overflow-hidden"
                        style={{ width: SLIDE_WIDTH, height: SLIDE_HEIGHT }}
                    >
                        <SlideView slide={slide} theme={presentation.theme} />
                    </div>
                ))}
            </div>
        </main>
    );
}
