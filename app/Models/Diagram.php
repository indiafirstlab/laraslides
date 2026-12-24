<?php

namespace App\Models;

use Database\Factories\DiagramFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Visible;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A drawing on a canvas larger than a slide, such as a flowchart or a
 * database schema, that slides show as a picture.
 *
 * @property int $id
 * @property int $presentation_id
 * @property string $title
 * @property int $width
 * @property int $height
 * @property list<array<string, mixed>> $elements
 */
#[Fillable(['title', 'width', 'height', 'elements'])]
#[Visible(['id', 'title', 'width', 'height', 'elements'])]
class Diagram extends Model
{
    /** @use HasFactory<DiagramFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<Presentation, $this>
     */
    public function presentation(): BelongsTo
    {
        return $this->belongsTo(Presentation::class);
    }

    /**
     * The copy of the diagram that a slide keeps.
     *
     * @return array{id: int, title: string, width: int, height: int, elements: list<array<string, mixed>>}
     */
    public function snapshot(): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'width' => $this->width,
            'height' => $this->height,
            'elements' => $this->elements,
        ];
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'width' => 'integer',
            'height' => 'integer',
            'elements' => 'array',
        ];
    }
}
