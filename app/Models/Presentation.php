<?php

namespace App\Models;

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
 * @property PresentationStatus $status
 * @property string|null $import_error
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['title', 'theme', 'status', 'import_error'])]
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
            'status' => PresentationStatus::class,
        ];
    }
}
