<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Someone in the audience who wants a question answered too.
 *
 * @property int $id
 * @property int $audience_question_id
 * @property string $voter
 */
#[Fillable(['voter'])]
class AudienceQuestionVote extends Model
{
    /**
     * @return BelongsTo<AudienceQuestion, $this>
     */
    public function question(): BelongsTo
    {
        return $this->belongsTo(AudienceQuestion::class, 'audience_question_id');
    }
}
