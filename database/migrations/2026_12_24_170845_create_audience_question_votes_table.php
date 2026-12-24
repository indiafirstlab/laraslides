<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('audience_question_votes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('audience_question_id')->constrained()->cascadeOnDelete();
            $table->uuid('voter');
            $table->timestamps();

            $table->unique(['audience_question_id', 'voter']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('audience_question_votes');
    }
};
