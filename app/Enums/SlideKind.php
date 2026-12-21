<?php

namespace App\Enums;

enum SlideKind: string
{
    case Layout = 'layout';
    case Canvas = 'canvas';
    case Markdown = 'markdown';
    case Image = 'image';
}
