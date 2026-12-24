<?php

namespace App\Models;

use Database\Factories\AudienceQuestionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A question that someone in the audience asked from their phone.
 *
 * @property int $id
 * @property int $live_session_id
 * @property string $voter
 * @property string $body
 * @property bool $is_answered
 * @property bool $is_hidden
 * @property int|null $votes_count
 */
#[Fillable(['voter', 'body', 'is_answered', 'is_hidden'])]
class AudienceQuestion extends Model
{
    /** @use HasFactory<AudienceQuestionFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<LiveSession, $this>
     */
    public function liveSession(): BelongsTo
    {
        return $this->belongsTo(LiveSession::class);
    }

    /**
     * @return HasMany<AudienceQuestionVote, $this>
     */
    public function votes(): HasMany
    {
        return $this->hasMany(AudienceQuestionVote::class);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_answered' => 'boolean',
            'is_hidden' => 'boolean',
        ];
    }
}
