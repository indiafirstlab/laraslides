<?php

namespace App\Http\Controllers;

use App\Events\AudienceChanged;
use App\Models\AudienceQuestion;
use App\Models\Presentation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * What the presenter decides about the audience: which poll is open, which
 * questions are answered or hidden, and starting a poll over.
 */
class AudienceModerationController extends Controller
{
    /**
     * Open the poll on the slide that is shown, or close all polls.
     */
    public function poll(Request $request, Presentation $presentation): RedirectResponse
    {
        $validated = $request->validate([
            'poll' => ['present', 'nullable', 'string', Rule::in(array_keys($presentation->polls()))],
        ]);

        $session = $presentation->liveSession()->firstOrFail();

        if ($session->active_poll !== $validated['poll']) {
            $session->update(['active_poll' => $validated['poll']]);
            AudienceChanged::dispatch($session);
        }

        return back();
    }

    public function clearPoll(Presentation $presentation, string $poll): RedirectResponse
    {
        $session = $presentation->liveSession()->firstOrFail();
        $session->pollVotes()->where('element_id', $poll)->delete();

        AudienceChanged::dispatch($session);

        return back();
    }

    public function updateQuestion(Request $request, Presentation $presentation, AudienceQuestion $question): RedirectResponse
    {
        $session = $presentation->liveSession()->firstOrFail();
        abort_unless($question->live_session_id === $session->id, 404);

        $question->update($request->validate([
            'is_answered' => ['sometimes', 'boolean'],
            'is_hidden' => ['sometimes', 'boolean'],
        ]));

        AudienceChanged::dispatch($session);

        return back();
    }
}
