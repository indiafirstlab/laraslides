<?php

namespace App\Http\Controllers;

use App\Actions\SendMediaPart;
use App\Models\Presentation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PresentationAudioController extends Controller
{
    public function store(Request $request, Presentation $presentation): JsonResponse
    {
        $request->validate([
            'audio' => [
                'required',
                'file',
                'extensions:mp3,m4a,ogg,wav',
                'mimetypes:audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,audio/wav,audio/x-wav,audio/vnd.wave,video/mp4,application/ogg',
                'max:51200',
            ],
        ]);

        $file = $request->file('audio');
        $path = $file->storeAs(
            $presentation->imageDirectory(),
            // The guessed extension of an M4A file is "mp4", which hides that it is a sound.
            Str::random(40).'.'.Str::lower($file->getClientOriginalExtension()),
            'public',
        );

        return response()->json(['name' => basename((string) $path)], 201);
    }

    /**
     * Send part of a sound, so that it can start at once and be skipped through.
     */
    public function show(Request $request, Presentation $presentation, string $audio, SendMediaPart $sendMediaPart): BinaryFileResponse
    {
        return $sendMediaPart->handle($request, $presentation, $audio);
    }
}
