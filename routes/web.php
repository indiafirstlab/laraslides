<?php

use App\Http\Controllers\ImportController;
use App\Http\Controllers\LiveSessionController;
use App\Http\Controllers\PresentationController;
use App\Http\Controllers\PresentationImageController;
use App\Http\Controllers\PresentationVideoController;
use App\Http\Controllers\RemoteController;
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
    Route::post('imports', [ImportController::class, 'store'])->name('imports.store');

    Route::get('presentations/{presentation}/live', [LiveSessionController::class, 'show'])->name('live.show');
    Route::put('presentations/{presentation}/live', [LiveSessionController::class, 'update'])->name('live.update');
});

Route::get('remote/{liveSession:token}', [RemoteController::class, 'show'])->name('remote.show');
