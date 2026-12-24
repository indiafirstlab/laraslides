<?php

namespace App\Actions;

use App\Models\Presentation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class SendMediaPart
{
    /**
     * The most bytes to send at once. The development server handles one
     * request at a time, so a paused video must not keep it busy.
     */
    public const int CHUNK_SIZE = 2 * 1024 * 1024;

    /**
     * Send part of a video or sound, so that it can start at once and be skipped through.
     */
    public function handle(Request $request, Presentation $presentation, string $name): BinaryFileResponse
    {
        $path = "{$presentation->imageDirectory()}/$name";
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
