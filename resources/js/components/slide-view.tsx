import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, Ref, ReactNode } from 'react';
import { SlideContent } from '@/components/slide-content';
import type { SlideEdit } from '@/components/slide-element';
import { useSlideSize } from '@/hooks/use-slide-size';
import { colorCss, imageUrl, readableOn } from '@/lib/slides';
import { cn } from '@/lib/utils';
import type { Slide, Theme } from '@/types';

type Props = {
    slide: Slide;
    theme: Theme;
    className?: string;
    /** The element that scrolls when a slide is taller than the screen. */
    scrollRef?: Ref<HTMLDivElement>;
    children?: ReactNode;
    /** Lets text be typed on the slide and shows empty placeholders. */
    edit?: SlideEdit;
    /** Set while presenting: makes links and videos work. */
    presentationId?: number;
    /** How many animated items are visible. Leave out to show everything. */
    step?: number;
};

/** Text and accent colors that stay readable on the slide's background. */
function designStyle(slide: Slide): CSSProperties {
    const { color, image, shade } = slide.content.background ?? {};
    const style = (
        ink: string,
        accent?: string,
        onAccent = 'var(--slide-theme-accent)',
    ) =>
        ({
            color: 'var(--slide-ink)',
            '--slide-ink': ink,
            ...(accent && {
                '--slide-accent': accent,
                '--slide-on-accent': onAccent,
            }),
        }) as CSSProperties;

    if (image) {
        return shade ? style(shade === 'dark' ? '#ffffff' : '#15203a') : {};
    }

    if (color === 'accent') {
        return style('var(--slide-background)', 'var(--slide-background)');
    }

    // The theme's accent may be hard to see on another background.
    return color?.startsWith('#')
        ? style(readableOn(color), readableOn(color), color)
        : {};
}

function Background({ slide }: { slide: Slide }) {
    const { color, image, shade } = slide.content.background ?? {};

    if (image) {
        return (
            <div className="absolute inset-0">
                <img
                    className="size-full object-cover"
                    src={imageUrl(image)}
                    alt=""
                />
                {shade && (
                    <div
                        className={cn(
                            'absolute inset-0',
                            shade === 'dark' ? 'bg-black/55' : 'bg-white/70',
                        )}
                    />
                )}
            </div>
        );
    }

    return color && color !== 'background' ? (
        <div
            className="absolute inset-0"
            style={{ background: colorCss(color) }}
        />
    ) : null;
}

/**
 * Draws a slide at 1280 pixels wide and scales the result to the available width, so
 * text wraps identically in thumbnails, on the big screen and on the phone.
 */
export function SlideView({
    slide,
    theme,
    className,
    scrollRef,
    children,
    edit,
    presentationId,
    step,
}: Props) {
    const frameRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(0);
    const { width, height } = useSlideSize();

    useEffect(() => {
        const frame = frameRef.current;

        if (!frame) {
            return;
        }

        const observer = new ResizeObserver(([entry]) => {
            setScale(entry.contentRect.width / width);
        });

        observer.observe(frame);

        return () => observer.disconnect();
    }, [width]);

    return (
        <div
            ref={frameRef}
            data-theme={theme}
            className={cn('slide relative w-full overflow-hidden', className)}
            style={{ aspectRatio: `${width} / ${height}` }}
        >
            <Background slide={slide} />
            <div
                ref={scrollRef}
                className="absolute top-0 left-0 origin-top-left overflow-hidden"
                style={{
                    ...designStyle(slide),
                    width,
                    height,
                    transform: `scale(${scale})`,
                }}
            >
                <SlideContent
                    slide={slide}
                    edit={edit}
                    presentationId={presentationId}
                    step={step}
                />
            </div>
            {children}
        </div>
    );
}
