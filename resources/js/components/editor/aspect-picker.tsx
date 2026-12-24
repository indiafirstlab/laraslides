import { Button } from '@/components/button';
import { Menu } from '@/components/editor/menu';
import { aspects } from '@/lib/slides';
import { cn } from '@/lib/utils';
import type { AspectRatio } from '@/types';

type Props = {
    value: AspectRatio;
    onChange: (aspect: AspectRatio) => void;
};

/** The shape of every slide. Items move along when it changes. */
export function AspectPicker({ value, onChange }: Props) {
    return (
        <Menu variant="secondary" name="Slide shape" label={value}>
            {(close) => (
                <div className="flex w-64 flex-col gap-1">
                    <p className="px-3 pt-1 pb-2 text-muted">
                        Every slide gets this shape. Items keep their size and
                        move along.
                    </p>
                    {aspects.map((aspect) => {
                        const [across, down] = aspect.value
                            .split(':')
                            .map(Number);

                        return (
                            <Button
                                key={aspect.value}
                                variant="quiet"
                                aria-pressed={aspect.value === value}
                                className={cn(
                                    'justify-start gap-3',
                                    aspect.value === value &&
                                        'bg-ink text-white hover:bg-ink',
                                )}
                                onClick={() => {
                                    onChange(aspect.value);
                                    close();
                                }}
                            >
                                <span className="flex size-6 items-center justify-center">
                                    <span
                                        aria-hidden="true"
                                        className="block rounded-xs border-2 border-current"
                                        style={{
                                            width:
                                                across > down
                                                    ? 22
                                                    : (22 * across) / down,
                                            height:
                                                down > across
                                                    ? 22
                                                    : (22 * down) / across,
                                        }}
                                    />
                                </span>
                                {aspect.label}
                            </Button>
                        );
                    })}
                </div>
            )}
        </Menu>
    );
}
