<?php

namespace App\Models;

use App\Enums\SlideKind;
use Database\Factories\SlideFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Visible;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $id
 * @property int $presentation_id
 * @property int $position
 * @property SlideKind $kind
 * @property array<string, mixed> $content
 * @property string|null $notes
 */
#[Fillable(['id', 'position', 'kind', 'content', 'notes'])]
#[Visible(['id', 'kind', 'content', 'notes'])]
class Slide extends Model
{
    /** @use HasFactory<SlideFactory> */
    use HasFactory, HasUuids;

    /**
     * @return BelongsTo<Presentation, $this>
     */
    public function presentation(): BelongsTo
    {
        return $this->belongsTo(Presentation::class);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'position' => 'integer',
            'kind' => SlideKind::class,
            'content' => 'array',
        ];
    }
}
