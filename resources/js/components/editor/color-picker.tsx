import { colorCss } from '@/lib/slides';
import { cn } from '@/lib/utils';
import type { SlideColor, Theme } from '@/types';

const themeColors: { value: SlideColor; label: string }[] = [
    { value: 'ink', label: 'Theme text' },
    { value: 'accent', label: 'Theme accent' },
    { value: 'background', label: 'Theme background' },
];

const colors: { value: SlideColor; label: string }[] = [
    { value: '#ffffff', label: 'White' },
    { value: '#8a94a6', label: 'Gray' },
    { value: '#15203a', label: 'Navy' },
    { value: '#1f3fd0', label: 'Blue' },
    { value: '#00837a', label: 'Teal' },
    { value: '#1a7f37', label: 'Green' },
    { value: '#ffb627', label: 'Yellow' },
    { value: '#e8590c', label: 'Orange' },
    { value: '#c9252d', label: 'Red' },
    { value: '#b0105c', label: 'Pink' },
    { value: '#6b3fc4', label: 'Purple' },
];

type Props = {
    label: string;
    theme: Theme;
    value: SlideColor | null | undefined;
    /** Adds a choice without a color, with this name. */
    none?: string;
    onChange: (color: SlideColor | null) => void;
};

export function ColorPicker({ label, theme, value, none, onChange }: Props) {
    return (
        <fieldset>
            <legend className="mb-1.5 text-sm font-medium">{label}</legend>
            <div
                data-theme={theme}
                className="slide flex max-w-60 flex-wrap gap-1.5"
                style={{ background: 'none' }}
            >
                {none && (
                    <button
                        type="button"
                        aria-pressed={!value}
                        className={cn(
                            'h-7 rounded-md bg-mount px-2 font-sans text-xs text-ink ring-1 ring-ink/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt',
                            !value && 'ring-3 ring-cobalt',
                        )}
                        onClick={() => onChange(null)}
                    >
                        {none}
                    </button>
                )}
                {[...themeColors, ...colors].map((color) => (
                    <button
                        key={color.value}
                        type="button"
                        title={color.label}
                        aria-label={color.label}
                        aria-pressed={value === color.value}
                        className={cn(
                            'size-7 rounded-full ring-1 ring-ink/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt',
                            value === color.value && 'ring-3 ring-cobalt',
                        )}
                        style={{ background: colorCss(color.value) }}
                        onClick={() => onChange(color.value)}
                    />
                ))}
                <input
                    type="color"
                    title="Any color"
                    aria-label={`${label}: any color`}
                    className="size-7 cursor-pointer rounded-full"
                    value={value?.startsWith('#') ? value : '#1f3fd0'}
                    onChange={(event) =>
                        onChange(event.target.value as SlideColor)
                    }
                />
            </div>
        </fieldset>
    );
}
