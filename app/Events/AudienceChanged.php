<?php

namespace App\Events;

use App\Models\LiveSession;
use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Votes, questions or the open poll changed. The message holds nothing:
 * every page that listens loads what it may see itself.
 */
class AudienceChanged implements ShouldBroadcastNow
{
    use Dispatchable;

    public function __construct(public LiveSession $liveSession)
    {
        //
    }

    /**
     * The audience channel is public, because people in the room have no account.
     *
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        return [new Channel("audience.{$this->liveSession->audience_token}")];
    }

    public function broadcastAs(): string
    {
        return 'changed';
    }

    /**
     * @return array<string, never>
     */
    public function broadcastWith(): array
    {
        return [];
    }
}
