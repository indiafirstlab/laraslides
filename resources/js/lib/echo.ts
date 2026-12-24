import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

/**
 * Connect to Reverb on this computer. Phones reach it by its Wi-Fi address,
 * so use whichever address the page itself was opened with.
 */
export function connectEcho(): Echo<'reverb'> {
    return new Echo({
        broadcaster: 'reverb',
        Pusher,
        key: import.meta.env.VITE_REVERB_APP_KEY,
        wsHost: window.location.hostname,
        wsPort: Number(import.meta.env.VITE_REVERB_PORT ?? 8080),
        forceTLS: false,
        enabledTransports: ['ws'],
    });
}
