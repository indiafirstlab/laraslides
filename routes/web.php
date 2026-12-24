<?php

use App\Http\Controllers\AudienceController;
use App\Http\Controllers\AudienceModerationController;
use App\Http\Controllers\DiagramController;
use App\Http\Controllers\ImportController;
use App\Http\Controllers\LiveSessionController;
use App\Http\Controllers\PresentationAudioController;
use App\Http\Controllers\PresentationController;
use App\Http\Controllers\PresentationImageController;
use App\Http\Controllers\PresentationVideoController;
use App\Http\Controllers\RemoteController;
use App\Http\Controllers\VideoExportController;
use App\Http\Middleware\EnsureThisComputer;
use Illuminate\Support\Facades\Route;

Route::middleware(EnsureThisComputer::class)->group(function (): void {
    Route::get('/', [PresentationController::class, 'index'])->name('home');
    Route::resource('presentations', PresentationController::class)->only(['store', 'edit', 'update', 'destroy']);
    Route::post('presentations/{presentation}/images', [PresentationImageController::class, 'store'])->name('presentations.images.store');
    Route::get('presentations/{presentation}/print', [PresentationController::class, 'print'])->name('presentations.print');
    Route::post('presentations/{presentation}/videos', [PresentationVideoController::class, 'store'])->name('presentations.videos.store');
    Route::get('presentations/{presentation}/videos/{video}', [PresentationVideoController::class, 'show'])
        ->where('video', '[A-Za-z0-9]+\.(mp4|webm)')
        ->name('presentations.videos.show');
    Route::post('presentations/{presentation}/audio', [PresentationAudioController::class, 'store'])->name('presentations.audio.store');
    Route::get('presentations/{presentation}/audio/{audio}', [PresentationAudioController::class, 'show'])
        ->where('audio', '[A-Za-z0-9]+\.(mp3|m4a|ogg|wav)')
        ->name('presentations.audio.show');
    Route::post('presentations/{presentation}/video-export', [VideoExportController::class, 'store'])->name('presentations.video-export.store');
    Route::resource('presentations.diagrams', DiagramController::class)->only(['store', 'edit', 'update', 'destroy'])->scoped();
    Route::post('imports', [ImportController::class, 'store'])->name('imports.store');

    Route::get('presentations/{presentation}/live', [LiveSessionController::class, 'show'])->name('live.show');
    Route::put('presentations/{presentation}/live', [LiveSessionController::class, 'update'])->name('live.update');
    Route::get('presentations/{presentation}/presenter', [LiveSessionController::class, 'presenter'])->name('live.presenter');
    Route::put('presentations/{presentation}/live/poll', [AudienceModerationController::class, 'poll'])->name('live.poll');
    Route::delete('presentations/{presentation}/live/poll/{poll}', [AudienceModerationController::class, 'clearPoll'])->name('live.poll.clear');
    Route::patch('presentations/{presentation}/live/questions/{question}', [AudienceModerationController::class, 'updateQuestion'])->name('live.questions.update');
});

Route::get('remote/{liveSession:token}', [RemoteController::class, 'show'])->name('remote.show');

Route::prefix('join/{liveSession:audience_token}')->name('audience.')->group(function (): void {
    Route::get('/', [AudienceController::class, 'show'])->name('show');
    Route::middleware('throttle:30,1')->group(function (): void {
        Route::post('votes', [AudienceController::class, 'vote'])->name('votes.store');
        Route::post('questions', [AudienceController::class, 'ask'])->name('questions.store');
        Route::post('questions/{question}/votes', [AudienceController::class, 'upvote'])->name('questions.votes.store');
    });
});
