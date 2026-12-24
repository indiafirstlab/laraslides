<?php

namespace App\Models;

use App\Enums\AspectRatio;
use App\Enums\PresentationStatus;
use App\Enums\Theme;
use Database\Factories\PresentationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $title
 * @property Theme $theme
 * @property AspectRatio $aspect
 * @property PresentationStatus $status
 * @property string|null $import_error
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['title', 'theme', 'aspect', 'status', 'import_error'])]
class Presentation extends Model
{
    /** @use HasFactory<PresentationFactory> */
    use HasFactory;

    /**
     * @return HasMany<Slide, $this>
     */
    public function slides(): HasMany
    {
        return $this->hasMany(Slide::class)->orderBy('position');
    }

    /**
     * @return HasMany<Diagram, $this>
     */
    public function diagrams(): HasMany
    {
        return $this->hasMany(Diagram::class)->orderBy('id');
    }

    /**
     * @return HasOne<Slide, $this>
     */
    public function firstSlide(): HasOne
    {
        return $this->hasOne(Slide::class)->ofMany('position', 'min');
    }

    /**
     * @return HasOne<LiveSession, $this>
     */
    public function liveSession(): HasOne
    {
        return $this->hasOne(LiveSession::class);
    }

    /**
     * The folder on the public disk that holds this presentation's images.
     */
    /**
     * The polls on the slides, by the id of their item.
     *
     * @return array<string, array{question: string, options: list<string>}>
     */
    public function polls(): array
    {
        $polls = [];

        foreach ($this->slides as $slide) {
            foreach ($slide->content['elements'] ?? [] as $element) {
                if (($element['type'] ?? null) === 'poll' && is_string($element['id'] ?? null)) {
                    $polls[$element['id']] = [
                        'question' => (string) ($element['poll']['question'] ?? ''),
                        'options' => array_values(array_map(strval(...), $element['poll']['options'] ?? [])),
                    ];
                }
            }
        }

        return $polls;
    }

    public function imageDirectory(): string
    {
        return "presentations/$this->id";
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'theme' => Theme::class,
            'aspect' => AspectRatio::class,
            'status' => PresentationStatus::class,
        ];
    }
}
