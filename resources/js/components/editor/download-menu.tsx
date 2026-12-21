import { useState } from 'react';
import { Button } from '@/components/button';
import { Menu } from '@/components/editor/menu';
import { Icon } from '@/components/icon';
import { print } from '@/routes/presentations';
import type { Deck } from '@/types';

type Props = { deck: Deck; onSave: () => Promise<boolean> };

export function DownloadMenu({ deck, onSave }: Props) {
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function downloadPowerPoint(close: () => void) {
        setIsBusy(true);
        setError(null);

        try {
            const { exportPowerPoint } = await import('@/lib/export-pptx');
            await exportPowerPoint(deck);
            close();
        } catch {
            setError('The PowerPoint file could not be made. Try again.');
        } finally {
            setIsBusy(false);
        }
    }

    async function openPdf(close: () => void) {
        // Opened before waiting, or the browser blocks it as a pop-up.
        const tab = window.open('', '_blank');

        if (await onSave()) {
            tab?.location.assign(print.url(deck.id));
            close();
        } else {
            tab?.close();
            setError('Your latest changes are not saved. Try again.');
        }
    }

    return (
        <Menu
            variant="room"
            name="Download"
            disabled={deck.slides.length === 0}
            label={
                <>
                    <Icon name="download" />
                    <span className="max-xl:sr-only">Download</span>
                </>
            }
        >
            {(close) => (
                <div className="flex w-72 flex-col gap-1">
                    <Button
                        variant="quiet"
                        className="h-auto flex-col items-start gap-0 py-2 text-left"
                        disabled={isBusy}
                        onClick={() => void downloadPowerPoint(close)}
                    >
                        {isBusy ? 'Making your file' : 'PowerPoint (.pptx)'}
                        <span className="font-normal text-muted">
                            Text, tables and charts can be edited
                        </span>
                    </Button>
                    <Button
                        variant="quiet"
                        className="h-auto flex-col items-start gap-0 py-2 text-left"
                        onClick={() => void openPdf(close)}
                    >
                        PDF
                        <span className="font-normal text-muted">
                            Looks exactly like your slides
                        </span>
                    </Button>
                    {error && (
                        <p role="alert" className="px-3 py-2 text-danger">
                            {error}
                        </p>
                    )}
                </div>
            )}
        </Menu>
    );
}
