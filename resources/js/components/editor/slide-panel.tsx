import { Button } from '@/components/button';
import { Choices } from '@/components/editor/choices';
import { ColorPicker } from '@/components/editor/color-picker';
import { FileUpload } from '@/components/editor/file-upload';
import { SlideView } from '@/components/slide-view';
import { layouts, layoutSlide } from '@/lib/layouts';
import { cn } from '@/lib/utils';
import { store as storeImage } from '@/routes/presentations/images';
import type {
    Slide,
    SlideBackground,
    SlideDesign,
    SlideLayout,
    Theme,
    TransitionName,
    UploadedImage,
} from '@/types';

/** Small examples of every layout; the same for each slide. */
export const layoutSamples = layouts.map(({ value, label }) => ({
    value,
    label,
    slide: layoutSlide(value, {
        heading: value === 'quote' ? 'Words worth remembering' : 'Heading',
        body: value === 'bullets' ? 'First\nSecond\nThird' : 'A few words',
        'body-2': 'More words',
    }),
}));

type Props = {
    presentationId: number;
    theme: Theme;
    slide: Slide;
    onLayout: (layout: SlideLayout) => void;
    onDesign: (design: SlideDesign) => void;
    onDesignAll: (design: SlideDesign) => void;
};

/** Settings of the whole slide, shown when no item is selected. */
export function SlidePanel({
    presentationId,
    theme,
    slide,
    onLayout,
    onDesign,
    onDesignAll,
}: Props) {
    const { background, transition } = slide.content;
    const setBackground = (changes: SlideBackground | undefined) =>
        onDesign({ background: changes });

    return (
        <>
            {slide.kind === 'canvas' && (
                <fieldset>
                    <legend className="mb-2 text-sm font-medium">Layout</legend>
                    <div className="grid grid-cols-3 gap-2">
                        {layoutSamples.map((layout) => (
                            <button
                                key={layout.value}
                                type="button"
                                aria-pressed={
                                    layout.value === slide.content.layout
                                }
                                className={cn(
                                    'rounded-md p-1 text-left ring-1 ring-ink/15 hover:ring-ink/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt',
                                    layout.value === slide.content.layout &&
                                        'ring-2 ring-cobalt hover:ring-cobalt',
                                )}
                                onClick={() => onLayout(layout.value)}
                            >
                                <span aria-hidden="true">
                                    <SlideView
                                        theme={theme}
                                        className="rounded-xs"
                                        slide={layout.slide}
                                    />
                                </span>
                                <span className="block pt-1 text-xs">
                                    {layout.label}
                                </span>
                            </button>
                        ))}
                    </div>
                </fieldset>
            )}

            {slide.kind !== 'image' && (
                <div className="flex flex-col gap-3">
                    <ColorPicker
                        label="Background"
                        theme={theme}
                        value={background?.color}
                        none="Theme"
                        onChange={(color) =>
                            setBackground(color ? { color } : undefined)
                        }
                    />
                    <div className="flex flex-wrap items-start gap-1.5">
                        <FileUpload<UploadedImage>
                            field="image"
                            url={storeImage.url(presentationId)}
                            accept="image/jpeg,image/png,image/gif,image/webp"
                            label={
                                background?.image
                                    ? 'Replace background picture'
                                    : 'Use a picture'
                            }
                            error="The picture was not uploaded. Use a JPG, PNG, GIF or WebP smaller than 20 MB."
                            onUploaded={({ path }) =>
                                setBackground({ image: path, shade: 'dark' })
                            }
                        />
                        {background?.image && (
                            <Button
                                variant="quiet"
                                onClick={() => setBackground(undefined)}
                            >
                                Remove
                            </Button>
                        )}
                    </div>
                    {background?.image && (
                        <Choices
                            label="Picture brightness"
                            value={background.shade ?? 'none'}
                            options={[
                                { value: 'dark', label: 'Darker' },
                                { value: 'none', label: 'As it is' },
                                { value: 'light', label: 'Lighter' },
                            ]}
                            onChange={(shade) =>
                                setBackground({
                                    ...background,
                                    shade: shade === 'none' ? undefined : shade,
                                })
                            }
                        />
                    )}
                </div>
            )}

            <div className="flex flex-col items-start gap-2">
                <Choices<TransitionName | 'none'>
                    label="When this slide comes in"
                    value={transition ?? 'none'}
                    options={[
                        { value: 'none', label: 'No effect' },
                        { value: 'fade', label: 'Fade' },
                        { value: 'push', label: 'Push' },
                        { value: 'zoom', label: 'Zoom' },
                    ]}
                    onChange={(value) =>
                        onDesign({
                            transition: value === 'none' ? undefined : value,
                        })
                    }
                />
                <Button
                    variant="secondary"
                    onClick={() => onDesignAll({ transition })}
                >
                    Use for all slides
                </Button>
            </div>
        </>
    );
}
