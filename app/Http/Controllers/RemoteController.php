<?php

namespace App\Http\Controllers;

use App\Models\LiveSession;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class RemoteController extends Controller
{
    /**
     * The session key that holds a phone's own identifier.
     */
    public const string DEVICE_KEY = 'remote_device_id';

    /**
     * Show the phone remote. The first phone to open the link becomes the remote.
     */
    public function show(Request $request, LiveSession $liveSession): Response
    {
        $deviceId = $request->session()->remember(self::DEVICE_KEY, fn (): string => (string) Str::uuid());

        abort_unless(
            $liveSession->claimFor($deviceId),
            403,
            'Another phone is already connected. Make a new code on the computer to use this one.',
        );

        $presentation = $liveSession->presentation;

        return Inertia::render('live/remote', [
            'presentation' => [
                ...$presentation->only(['id', 'title', 'theme', 'aspect']),
                'slides' => $presentation->slides,
            ],
            'token' => $liveSession->token,
        ]);
    }
}
