<?php

namespace App\Http\Controllers;

use App\Actions\ConvertVideoToMp4;
use App\Exceptions\DocumentConversionException;
use App\Models\Presentation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class VideoExportController extends Controller
{
    /**
     * Turn the video recorded in the browser into an MP4 file and send it back.
     */
    public function store(Request $request, Presentation $presentation, ConvertVideoToMp4 $convertVideoToMp4): BinaryFileResponse
    {
        $request->validate([
            'video' => ['required', 'file', 'mimetypes:video/webm,audio/webm', 'max:102400'],
        ]);

        $directory = storage_path('app/private/video-exports');
        File::ensureDirectoryExists($directory);
        $mp4Path = $directory.'/'.Str::uuid().'.mp4';

        try {
            $convertVideoToMp4->handle($request->file('video')->getRealPath(), $mp4Path);
        } catch (DocumentConversionException $exception) {
            File::delete($mp4Path);

            throw ValidationException::withMessages(['video' => $exception->getMessage()]);
        }

        return response()
            ->download($mp4Path, (Str::slug($presentation->title) ?: 'presentation').'.mp4', ['Content-Type' => 'video/mp4'])
            ->deleteFileAfterSend();
    }
}
