<?php

namespace App\Http\Controllers;

use App\Actions\FindNetworkAddresses;
use App\Models\LiveSession;
use App\Models\Presentation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LiveSessionController extends Controller
{
    /**
     * Show the big screen for a presentation.
     */
    public function show(Request $request, Presentation $presentation, FindNetworkAddresses $findNetworkAddresses): Response|RedirectResponse
    {
        if ($presentation->slides->isEmpty()) {
            return to_route('presentations.edit', $presentation);
        }

        $session = $presentation->liveSession()->firstOrCreate([], ['token' => LiveSession::newToken()]);
        $path = route('remote.show', $session, absolute: false);

        return Inertia::render('live/screen', [
            'presentation' => [
                ...$presentation->only(['id', 'title', 'theme']),
                'slides' => $presentation->slides,
            ],
            'token' => $session->token,
            'isCodeUsed' => $session->device_id !== null,
            'remoteUrls' => array_map(
                fn (string $address): string => "http://$address:{$request->getPort()}$path",
                $findNetworkAddresses->handle(),
            ),
        ]);
    }

    /**
     * Make a new code, which disconnects the phone that used the old one.
     */
    public function update(Presentation $presentation): RedirectResponse
    {
        $presentation->liveSession()->updateOrCreate([], [
            'token' => LiveSession::newToken(),
            'device_id' => null,
        ]);

        return to_route('live.show', $presentation);
    }
}
