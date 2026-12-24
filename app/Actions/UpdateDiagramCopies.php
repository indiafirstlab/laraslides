<?php

namespace App\Actions;

use App\Enums\SlideKind;
use App\Models\Diagram;
use App\Models\Slide;

/**
 * Slides keep a copy of each diagram they show, so that they present and
 * export without loading it. This brings those copies up to date.
 */
class UpdateDiagramCopies
{
    /**
     * @return int How many slides changed.
     */
    public function handle(Diagram $diagram): int
    {
        $changed = 0;

        $diagram->presentation->slides()
            ->where('kind', SlideKind::Canvas)
            ->each(function (Slide $slide) use ($diagram, &$changed): void {
                $content = $slide->content;
                $hasCopy = false;

                foreach ($content['elements'] ?? [] as $index => $element) {
                    if (($element['type'] ?? null) === 'diagram' && ($element['diagram']['id'] ?? null) === $diagram->id) {
                        $content['elements'][$index]['diagram'] = $diagram->snapshot();
                        $hasCopy = true;
                    }
                }

                if ($hasCopy) {
                    $slide->update(['content' => $content]);
                    $changed++;
                }
            });

        return $changed;
    }
}
