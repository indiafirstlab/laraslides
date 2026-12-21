<?php

namespace App\Http\Controllers;

use App\Models\Presentation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PresentationVideoController extends Controller
{
    /**
     * The most bytes to send at once. The development server handles one
     * request at a time, so a paused video must not keep it busy.
     */
    private const int CHUNK_SIZE = 2 * 1024 * 1024;

    public function store(Request $request, Presentation $presentation): JsonResponse
    {
        $request->validate([
            'video' => ['required', 'file', 'extensions:mp4,webm', 'mimetypes:video/mp4,video/webm', 'max:102400'],
        ]);

        $path = $request->file('video')->store($presentation->imageDirectory(), 'public');

        return response()->json(['name' => basename((string) $path)], 201);
    }

    /**
     * Send part of a video, so that it can start at once and be skipped through.
     */
    public function show(Request $request, Presentation $presentation, string $video): BinaryFileResponse
    {
        $path = "{$presentation->imageDirectory()}/$video";
        abort_unless(Storage::disk('public')->exists($path), 404);

        if (preg_match('/^bytes=(\d+)-(\d*)$/', (string) $request->header('Range'), $range)) {
            $start = (int) $range[1];
            $limit = $start + self::CHUNK_SIZE - 1;
            $end = $range[2] === '' ? $limit : min((int) $range[2], $limit);
            $request->headers->set('Range', "bytes=$start-$end");
        }

        return response()->file(Storage::disk('public')->path($path));
    }
}
