<?php

namespace App\Models;

use Database\Factories\LiveSessionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property int $presentation_id
 * @property string $token
 * @property string|null $device_id
 */
#[Fillable(['token', 'device_id'])]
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
