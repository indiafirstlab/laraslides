import { router } from '@inertiajs/react';
import { useEffect, useEffectEvent } from 'react';
import { connectEcho } from '@/lib/echo';

/**
 * Load the given props again whenever the audience votes or asks something,
 * or the presenter opens a poll. Changes that come quickly after each other
 * are loaded once.
 */
export function useAudienceChannel(token: string | null, only: string[]) {
    const reload = useEffectEvent(() => router.reload({ only }));

    useEffect(() => {
        if (!token) {
            return;
        }

        const echo = connectEcho();
        let timer: number | undefined;

        echo.channel(`audience.${token}`).listen('.changed', () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(reload, 250);
        });

        return () => {
            window.clearTimeout(timer);
            echo.disconnect();
        };
    }, [token]);
}
