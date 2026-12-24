<?php

namespace Database\Factories;

use App\Models\LiveSession;
use App\Models\PollVote;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PollVote>
 */
class PollVoteFactory extends Factory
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
            'element_id' => fake()->uuid(),
            'option' => fake()->numberBetween(0, 3),
            'voter' => fake()->uuid(),
        ];
    }
}
