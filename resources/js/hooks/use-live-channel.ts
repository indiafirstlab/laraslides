import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { LiveMessages } from '@/types';

type Handlers = {
    [Name in keyof LiveMessages]?: (message: LiveMessages[Name]) => void;
};

type Channel = ReturnType<Echo<'reverb'>['private']>;

/**
 * Join the private channel shared by the big screen and the phone. Messages go
 * straight between the two through Reverb, without a request to Laravel.
 */
export function useLiveChannel(token: string, handlers: Handlers) {
    const channelRef = useRef<Channel | null>(null);
    const [isOnline, setIsOnline] = useState(false);

    const receive = useEffectEvent(
        <Name extends keyof LiveMessages>(
            name: Name,
            message: LiveMessages[Name],
        ) => handlers[name]?.(message),
    );

    useEffect(() => {
        const echo = new Echo({
            broadcaster: 'reverb',
            Pusher,
            key: import.meta.env.VITE_REVERB_APP_KEY,
            // The phone reaches this computer by its Wi-Fi address, so use
            // whichever address the page itself was opened with.
            wsHost: window.location.hostname,
            wsPort: Number(import.meta.env.VITE_REVERB_PORT ?? 8080),
            forceTLS: false,
            enabledTransports: ['ws'],
        });

        const channel = echo.private(`live.${token}`);
        const names = ['hello', 'state', 'command', 'laser'] as const;

        names.forEach((name) =>
            channel.listenForWhisper(name, (message: never) =>
                receive(name, message),
            ),
        );

        channel.subscribed(() => {
            channelRef.current = channel;
            setIsOnline(true);
        });

        echo.connector.pusher.connection.bind(
            'state_change',
            ({ current }: { current: string }) => {
                if (current !== 'connected') {
                    channelRef.current = null;
                    setIsOnline(false);
                }
            },
        );

        return () => {
            channelRef.current = null;
            echo.disconnect();
        };
    }, [token]);

    function send<Name extends keyof LiveMessages>(
        name: Name,
        message: LiveMessages[Name],
    ): void {
        channelRef.current?.whisper(name, message);
    }

    return { isOnline, send };
}
