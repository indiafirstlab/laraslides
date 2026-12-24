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
        Schema::table('live_sessions', function (Blueprint $table) {
            $table->string('audience_token', 64)->nullable()->unique()->after('device_id');
            $table->string('active_poll', 64)->nullable()->after('audience_token');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('live_sessions', function (Blueprint $table) {
            $table->dropUnique(['audience_token']);
            $table->dropColumn(['audience_token', 'active_poll']);
        });
    }
};
