import { useEffect, useEffectEvent, useRef } from 'react';
import type { PresenterMessages } from '@/types';

type Handlers = {
    [Name in keyof PresenterMessages]?: (
        message: PresenterMessages[Name],
    ) => void;
};

type Envelope = {
    [Name in keyof PresenterMessages]: {
        name: Name;
        message: PresenterMessages[Name];
    };
}[keyof PresenterMessages];

/**
 * Talk between the big screen and the presenter's window. Both are windows of
 * the same browser on this computer, so no server is needed.
 */
export function usePresenterChannel(token: string, handlers: Handlers) {
    const channelRef = useRef<BroadcastChannel | null>(null);

    const receive = useEffectEvent(({ name, message }: Envelope) =>
        (handlers[name] as ((value: typeof message) => void) | undefined)?.(
            message,
        ),
    );

    useEffect(() => {
        const channel = new BroadcastChannel(`presenter.${token}`);
        channel.onmessage = (event: MessageEvent<Envelope>) =>
            receive(event.data);
        channelRef.current = channel;

        return () => {
            channelRef.current = null;
            channel.close();
        };
    }, [token]);

    function send<Name extends keyof PresenterMessages>(
        name: Name,
        message: PresenterMessages[Name],
    ): void {
        channelRef.current?.postMessage({ name, message });
    }

    return { send };
}
