import { useHttp } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { update } from '@/routes/presentations';
import type { Deck } from '@/types';

export type SaveStatus = 'saved' | 'saving' | 'failed';

const DELAY = 700;

/** Save the whole deck shortly after the last change, one request at a time. */
export function useAutosave(deck: Deck) {
    const http = useHttp<Record<string, never>, null>({});
    const httpRef = useRef(http);
    const latest = useRef(deck);
    const saved = useRef(deck);
    const running = useRef<Promise<boolean> | null>(null);
    const [status, setStatus] = useState<SaveStatus>('saved');

    useEffect(() => {
        httpRef.current = http;
    });

    /** Resolves to true once everything is stored. */
    const save = useCallback((): Promise<boolean> => {
        async function run(): Promise<boolean> {
            try {
                while (latest.current !== saved.current) {
                    const snapshot = latest.current;
                    setStatus('saving');
                    httpRef.current.transform(
                        () =>
                            ({
                                title:
                                    snapshot.title.trim() ||
                                    'Untitled presentation',
                                theme: snapshot.theme,
                                aspect: snapshot.aspect,
                                slides: snapshot.slides,
                            }) as never,
                    );
                    let isStored = false;
                    await httpRef.current.put(update.url(snapshot.id), {
                        onSuccess: () => {
                            isStored = true;
                        },
                    });

                    if (!isStored) {
                        throw new Error('The deck was not stored.');
                    }

                    saved.current = snapshot;
                }

                setStatus('saved');

                return true;
            } catch {
                setStatus('failed');

                return false;
            } finally {
                running.current = null;
            }
        }

        running.current ??= run();

        return running.current;
    }, []);

    useEffect(() => {
        latest.current = deck;

        if (deck === saved.current) {
            return;
        }

        const timer = window.setTimeout(() => void save(), DELAY);

        return () => window.clearTimeout(timer);
    }, [deck, save]);

    useEffect(() => {
        function warn(event: BeforeUnloadEvent) {
            if (latest.current !== saved.current) {
                event.preventDefault();
            }
        }

        window.addEventListener('beforeunload', warn);

        return () => window.removeEventListener('beforeunload', warn);
    }, []);

    return { status, save };
}
