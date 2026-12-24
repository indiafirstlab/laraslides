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
        $session->ensureAudienceToken();
        $path = route('remote.show', $session, absolute: false);
        $audiencePath = route('audience.show', $session->audience_token, absolute: false);
        $addresses = $findNetworkAddresses->handle();

        return Inertia::render('live/screen', [
            'presentation' => [
                ...$presentation->only(['id', 'title', 'theme', 'aspect']),
                'slides' => $presentation->slides,
            ],
            'token' => $session->token,
            'audienceToken' => $session->audience_token,
            'isCodeUsed' => $session->device_id !== null,
            'remoteUrls' => array_map(
                fn (string $address): string => "http://$address:{$request->getPort()}$path",
                $addresses,
            ),
            'audienceUrls' => array_map(
                fn (string $address): string => "http://$address:{$request->getPort()}$audiencePath",
                $addresses,
            ),
            'audience' => fn (): array => $this->audience($session),
        ]);
    }

    /**
     * Show the presenter's own window: notes, the next slide and the time.
     * It follows the big screen, which runs in another window of this browser.
     */
    public function presenter(Presentation $presentation): Response|RedirectResponse
    {
        $session = $presentation->liveSession()->first();

        if ($session === null || $presentation->slides->isEmpty()) {
            return to_route('live.show', $presentation);
        }

        $session->ensureAudienceToken();

        return Inertia::render('live/presenter', [
            'presentation' => [
                ...$presentation->only(['id', 'title', 'theme', 'aspect']),
                'slides' => $presentation->slides,
            ],
            'token' => $session->token,
            'audienceToken' => $session->audience_token,
            'audience' => fn (): array => $this->audience($session),
        ]);
    }

    /**
     * What the audience sent: votes for each poll, and all questions.
     *
     * @return array{activePoll: string|null, results: array<string, list<int>>, questions: list<array<string, mixed>>}
     */
    private function audience(LiveSession $session): array
    {
        return [
            'activePoll' => $session->active_poll,
            'results' => $session->pollResults(),
            'questions' => $session->questionList(withHidden: true),
        ];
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
