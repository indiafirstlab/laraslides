<?php

namespace App\Http\Controllers;

use App\Actions\SendMediaPart;
use App\Models\Presentation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PresentationVideoController extends Controller
{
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
    public function show(Request $request, Presentation $presentation, string $video, SendMediaPart $sendMediaPart): BinaryFileResponse
    {
        return $sendMediaPart->handle($request, $presentation, $video);
    }
}
