<?php

namespace App\Enums;

/**
 * The shape of every slide in a presentation, as width to height.
 */
enum AspectRatio: string
{
    case Wide = '16:9';
    case Standard = '4:3';
    case Square = '1:1';
    case Portrait = '9:16';
}
