import { cn } from '@/lib/utils';

type Props<Value extends string> = {
    label: string;
    value: Value;
    options: { value: Value; label: string }[];
    onChange: (value: Value) => void;
};

/** A small set of options where exactly one is selected. */
export function Choices<Value extends string>({
    label,
    value,
    options,
    onChange,
}: Props<Value>) {
    return (
        <fieldset>
            <legend className="mb-1.5 text-sm font-medium">{label}</legend>
            <div className="flex flex-wrap gap-1.5">
                {options.map((option) => (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={option.value === value}
                        onClick={() => onChange(option.value)}
                        className={cn(
                            'min-h-8 rounded-md px-2.5 text-sm ring-1 ring-ink/20 hover:ring-ink/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt pointer-coarse:min-h-11',
                            option.value === value &&
                                'bg-ink text-white ring-ink',
                        )}
                    >
                        {option.label}
                    </button>
                ))}
            </div>
        </fieldset>
    );
}
