import { useHttp } from '@inertiajs/react';
import { useRef } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import { Button } from '@/components/button';
import type { ButtonVariant } from '@/components/button';
import { cn } from '@/lib/utils';

type Props<Uploaded> = {
    /** The name of the file in the request. */
    field: string;
    url: string;
    accept: string;
    label: ReactNode;
    error: string;
    variant?: ButtonVariant;
    disabled?: boolean;
    title?: string;
    onUploaded: (uploaded: Uploaded) => void;
};

export function FileUpload<Uploaded>({
    field,
    url,
    accept,
    label,
    error,
    variant = 'secondary',
    disabled = false,
    title,
    onUploaded,
}: Props<Uploaded>) {
    const inputRef = useRef<HTMLInputElement>(null);
    const http = useHttp<{ file: File | null }, Uploaded>({ file: null });

    function upload(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = '';

        if (!file) {
            return;
        }

        http.clearErrors();
        http.transform(() => ({ [field]: file }) as never);
        http.post(url, {
            onSuccess: (uploaded) => onUploaded(uploaded),
            onError: () => http.setError('file', error),
        }).catch(() => http.setError('file', error));
    }

    return (
        <div className="flex flex-col items-start gap-2 sm:relative">
            <input
                ref={inputRef}
                type="file"
                accept={accept}
                aria-label="File to upload"
                className="hidden"
                onChange={upload}
            />
            <Button
                variant={variant}
                disabled={disabled || http.processing}
                title={title}
                onClick={() => inputRef.current?.click()}
            >
                {http.processing
                    ? `Uploading ${http.progress?.percentage ?? 0}%`
                    : label}
            </Button>
            {http.errors.file && (
                <p
                    role="alert"
                    className={cn(
                        'w-72 max-w-full text-sm text-danger',
                        // In a bar the message must not push buttons around.
                        variant === 'quiet' &&
                            'absolute top-full left-0 z-20 max-w-none rounded-md bg-mount p-3 shadow-lg ring-1 ring-ink/15',
                    )}
                >
                    {http.errors.file}
                </p>
            )}
        </div>
    );
}
