<?php

namespace Database\Factories;

use App\Models\Diagram;
use App\Models\Presentation;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Diagram>
 */
class DiagramFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'presentation_id' => Presentation::factory(),
            'title' => fake()->words(2, true),
            'width' => 1920,
            'height' => 1080,
            'elements' => [
                [
                    'id' => fake()->uuid(),
                    'type' => 'shape',
                    'shape' => 'rounded',
                    'x' => 100,
                    'y' => 100,
                    'width' => 240,
                    'height' => 120,
                    'text' => 'Client',
                ],
            ],
        ];
    }
}
