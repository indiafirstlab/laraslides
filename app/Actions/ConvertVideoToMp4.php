<?php

namespace App\Actions;

use App\Exceptions\DocumentConversionException;
use Illuminate\Support\Facades\Process;
use Symfony\Component\Process\ExecutableFinder;

class ConvertVideoToMp4
{
    /**
     * The path of ffmpeg, or null when it is not installed.
     */
    public function binary(): ?string
    {
        $configured = config('services.converters.ffmpeg');

        return $configured
            ?: (new ExecutableFinder)->find('ffmpeg', null, ['/opt/homebrew/bin', '/usr/local/bin']);
    }

    /**
     * Turn a WebM video into an MP4 file that PowerPoint, phones and websites play.
     *
     * @throws DocumentConversionException
     */
    public function handle(string $webmPath, string $mp4Path): void
    {
        $binary = $this->binary()
            ?? throw new DocumentConversionException('Making MP4 videos needs ffmpeg. Install it with "brew install ffmpeg", or download the WebM video instead.');

        $result = Process::timeout(600)->run([
            $binary,
            '-y',
            '-i', $webmPath,
            '-c:v', 'libx264',
            '-preset', 'medium',
            '-crf', '20',
            '-pix_fmt', 'yuv420p',
            // H.264 needs an even width and height.
            '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
            '-movflags', '+faststart',
            '-an',
            $mp4Path,
        ]);

        if ($result->failed() || ! is_file($mp4Path) || filesize($mp4Path) === 0) {
            throw new DocumentConversionException('The video could not be turned into an MP4 file. Download the WebM video instead.');
        }
    }
}
