<?php

namespace App\Enums;

enum PresentationStatus: string
{
    case Ready = 'ready';
    case Importing = 'importing';
    case Failed = 'failed';
}
