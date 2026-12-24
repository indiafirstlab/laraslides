<?php

namespace App\Models;

use Database\Factories\LiveSessionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property int $presentation_id
 * @property string $token
 * @property string|null $device_id
 * @property string|null $audience_token
 * @property string|null $active_poll
 */
#[Fillable(['token', 'device_id', 'audience_token', 'active_poll'])]
#[Hidden(['device_id'])]
class LiveSession extends Model
{
    /** @use HasFactory<LiveSessionFactory> */
    use HasFactory;

    public static function newToken(): string
    {
        return Str::random(32);
    }

    /**
     * @return BelongsTo<Presentation, $this>
     */
    public function presentation(): BelongsTo
    {
        return $this->belongsTo(Presentation::class);
    }

    /**
     * @return HasMany<PollVote, $this>
     */
    public function pollVotes(): HasMany
    {
        return $this->hasMany(PollVote::class);
    }

    /**
     * @return HasMany<AudienceQuestion, $this>
     */
    public function questions(): HasMany
    {
        return $this->hasMany(AudienceQuestion::class);
    }

    /**
     * The link for the audience, made the first time someone needs it.
     */
    public function ensureAudienceToken(): string
    {
        if ($this->audience_token === null) {
            $this->update(['audience_token' => static::newToken()]);
        }

        return (string) $this->audience_token;
    }

    /**
     * The number of votes for each option of each poll.
     *
     * @return array<string, list<int>>
     */
    public function pollResults(): array
    {
        $results = [];

        foreach ($this->pollVotes()->toBase()->select(['element_id', 'option'])->selectRaw('count(*) as total')->groupBy('element_id', 'option')->get() as $row) {
            $counts = $results[$row->element_id] ?? [];
            $counts += array_fill(0, (int) $row->option + 1, 0);
            $counts[(int) $row->option] = (int) $row->total;
            ksort($counts);
            $results[$row->element_id] = array_values($counts);
        }

        return $results;
    }

    /**
     * Questions with the most votes first; answered ones last.
     *
     * @return list<array{id: int, body: string, votes: int, isAnswered: bool, isHidden: bool, hasVoted: bool, isMine: bool}>
     */
    public function questionList(?string $voter = null, bool $withHidden = false): array
    {
        return array_values($this->questions()
            ->when(! $withHidden, fn ($query) => $query->where('is_hidden', false))
            ->withCount('votes')
            ->withExists(['votes as has_voted' => fn ($query) => $query->where('voter', $voter ?? '')])
            ->orderBy('is_answered')
            ->orderByDesc('votes_count')
            ->latest('id')
            ->limit(100)
            ->get()
            ->map(fn (AudienceQuestion $question): array => [
                'id' => $question->id,
                'body' => $question->body,
                'votes' => (int) $question->votes_count,
                'isAnswered' => $question->is_answered,
                'isHidden' => $question->is_hidden,
                'hasVoted' => (bool) $question->getAttribute('has_voted'),
                'isMine' => $voter !== null && hash_equals($question->voter, $voter),
            ])
            ->all());
    }

    /**
     * Pair a phone with this session. Only the first phone succeeds.
     */
    public function claimFor(string $deviceId): bool
    {
        static::query()
            ->whereKey($this->getKey())
            ->whereNull('device_id')
            ->update(['device_id' => $deviceId]);

        $this->refresh();

        return $this->isControlledBy($deviceId);
    }

    public function isControlledBy(string $deviceId): bool
    {
        return $this->device_id !== null && hash_equals($this->device_id, $deviceId);
    }
}
