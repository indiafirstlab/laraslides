<?php

namespace Database\Factories;

use App\Models\AudienceQuestion;
use App\Models\LiveSession;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AudienceQuestion>
 */
class AudienceQuestionFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'live_session_id' => LiveSession::factory(),
            'voter' => fake()->uuid(),
            'body' => rtrim(fake()->sentence(), '.').'?',
        ];
    }

    public function answered(): static
    {
        return $this->state(['is_answered' => true]);
    }

    public function hidden(): static
    {
        return $this->state(['is_hidden' => true]);
    }
}
