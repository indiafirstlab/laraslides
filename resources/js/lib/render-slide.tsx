import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { SlideView } from '@/components/slide-view';
import { SlideSizeContext } from '@/hooks/use-slide-size';
import { slideSize } from '@/lib/slides';
import type { Deck, Slide } from '@/types';

/** Files turned into data URLs, so that a picture holds everything it needs. */
const inlined = new Map<string, Promise<string>>();

function toDataUrl(url: string): Promise<string> {
    const absolute = new URL(url, window.location.href).href;

    if (!inlined.has(absolute)) {
        inlined.set(
            absolute,
            fetch(absolute)
                .then((response) => {
                    if (!response.ok) {
                        throw new Error(`${absolute} could not be loaded.`);
                    }

                    return response.blob();
                })
                .then(
                    (blob) =>
                        new Promise<string>((resolve, reject) => {
                            const reader = new FileReader();
                            reader.onload = () =>
                                resolve(reader.result as string);
                            reader.onerror = () => reject(reader.error);
                            reader.readAsDataURL(blob);
                        }),
                )
                // A missing file must not stop the whole export.
                .catch(() => ''),
        );
    }

    return inlined.get(absolute)!;
}

/** Replace every url(...) in a piece of CSS by the file it points to. */
async function inlineUrls(css: string, base: string): Promise<string> {
    const found = [...css.matchAll(/url\((['"]?)([^'")]+)\1\)/g)];
    let result = css;

    for (const [whole, , url] of found) {
        if (url.startsWith('data:')) {
            continue;
        }

        const data = await toDataUrl(new URL(url, base).href);
        result = result.replace(whole, `url("${data}")`);
    }

    return result;
}

let styles: Promise<string> | null = null;

/**
 * All CSS of the page, with fonts built in. Only fonts that the page has
 * loaded are kept, because the others are never used on a slide.
 */
function pageStyles(): Promise<string> {
    styles ??= (async () => {
        const loaded = new Set(
            [...document.fonts]
                .filter((font) => font.status === 'loaded')
                .map((font) => font.family.replace(/['"]/g, '')),
        );
        const parts: string[] = [];

        for (const sheet of document.styleSheets) {
            const base = sheet.href ?? window.location.href;
            let rules: CSSRule[];

            try {
                rules = [...sheet.cssRules];
            } catch {
                // A style sheet from another site cannot be read.
                continue;
            }

            for (const rule of rules) {
                if (rule instanceof CSSFontFaceRule) {
                    const family = rule.style
                        .getPropertyValue('font-family')
                        .replace(/['"]/g, '')
                        .trim();

                    if (loaded.has(family)) {
                        parts.push(await inlineUrls(rule.cssText, base));
                    }
                } else {
                    parts.push(rule.cssText);
                }
            }
        }

        return parts.join('\n');
    })();

    return styles;
}

function nextFrame(): Promise<void> {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

/** Wait until a drawn slide has its final size, fonts and pictures. */
async function settle(frame: HTMLElement): Promise<void> {
    await document.fonts.ready;
    await Promise.allSettled(
        [...frame.querySelectorAll('img')].map((image) => image.decode()),
    );

    for (let tries = 0; tries < 60; tries++) {
        const content = frame.querySelector<HTMLElement>('.slide > div[style]');

        if (content?.style.transform === 'scale(1)') {
            break;
        }

        await nextFrame();
    }

    await nextFrame();
}

async function snapshot(
    slideElement: HTMLElement,
    width: number,
    height: number,
    scale: number,
): Promise<HTMLCanvasElement> {
    const clone = slideElement.cloneNode(true) as HTMLElement;
    clone.style.width = `${width}px`;
    clone.style.height = `${height}px`;
    clone.style.margin = '0';

    for (const image of clone.querySelectorAll('img')) {
        const source = image.getAttribute('src');

        if (source && !source.startsWith('data:')) {
            image.setAttribute('src', await toDataUrl(source));
        }

        image.removeAttribute('loading');
    }

    const wrapper = document.createElementNS(
        'http://www.w3.org/1999/xhtml',
        'div',
    );
    const style = document.createElementNS(
        'http://www.w3.org/1999/xhtml',
        'style',
    );
    style.textContent = await pageStyles();
    wrapper.append(style, clone);

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject x="0" y="0" width="100%" height="100%">${new XMLSerializer().serializeToString(wrapper)}</foreignObject></svg>`;
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await image.decode();

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext('2d')!;
    context.scale(scale, scale);
    context.drawImage(image, 0, 0, width, height);

    return canvas;
}

/**
 * Draw slides into pictures, one after the other, exactly as they look on
 * the big screen. Scale 2 gives pictures twice as large as the slide.
 */
export async function renderSlides(
    deck: Deck,
    slides: Slide[],
    {
        scale = 1,
        onProgress,
    }: { scale?: number; onProgress?: (done: number) => void } = {},
): Promise<HTMLCanvasElement[]> {
    const { width, height } = slideSize(deck.aspect);
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    Object.assign(host.style, {
        position: 'fixed',
        left: '-100000px',
        top: '0',
        width: `${width}px`,
        pointerEvents: 'none',
    });
    document.body.append(host);
    const root = createRoot(host);
    const pictures: HTMLCanvasElement[] = [];

    try {
        for (const [index, slide] of slides.entries()) {
            flushSync(() =>
                root.render(
                    <SlideSizeContext value={{ width, height }}>
                        <SlideView
                            key={slide.id}
                            slide={slide}
                            theme={deck.theme}
                        />
                    </SlideSizeContext>,
                ),
            );
            await settle(host);
            pictures.push(
                await snapshot(
                    host.querySelector<HTMLElement>('.slide')!,
                    width,
                    height,
                    scale,
                ),
            );
            onProgress?.(index + 1);
        }
    } finally {
        root.unmount();
        host.remove();
    }

    return pictures;
}

export function canvasToBlob(
    canvas: HTMLCanvasElement,
    type = 'image/png',
): Promise<Blob> {
    return new Promise((resolve, reject) =>
        canvas.toBlob(
            (blob) =>
                blob
                    ? resolve(blob)
                    : reject(new Error('No picture was made.')),
            type,
        ),
    );
}

/** A file name without characters that file systems refuse. */
export function fileName(title: string, extension: string): string {
    return `${title.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Presentation'}.${extension}`;
}

export function saveFile(blob: Blob, name: string): void {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
