import { useEffect } from 'react';

/**
 * Keeps the display on while presenting: with a phone as the remote, nobody
 * touches the computer. Browsers that cannot do this simply go on as usual.
 */
export function useWakeLock(isActive: boolean) {
    useEffect(() => {
        if (!isActive || !('wakeLock' in navigator)) {
            return;
        }

        let lock: WakeLockSentinel | null = null;
        let isCurrent = true;

        async function request() {
            if (document.visibilityState !== 'visible') {
                return;
            }

            try {
                const granted = await navigator.wakeLock.request('screen');

                if (isCurrent) {
                    lock = granted;
                } else {
                    void granted.release();
                }
            } catch {
                // Refused, for example when the battery is low.
            }
        }

        // The browser drops the lock whenever the page is hidden.
        const onVisible = () => void request();
        void request();
        document.addEventListener('visibilitychange', onVisible);

        return () => {
            isCurrent = false;
            document.removeEventListener('visibilitychange', onVisible);
            void lock?.release();
        };
    }, [isActive]);
}
