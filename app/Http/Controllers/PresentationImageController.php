<?php

namespace App\Http\Controllers;

use App\Models\Presentation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PresentationImageController extends Controller
{
    public function store(Request $request, Presentation $presentation): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,gif,webp', 'max:20480'],
        ]);

        $image = $request->file('image');
        [$width, $height] = getimagesize($image->getRealPath()) ?: [0, 0];

        return response()->json([
            'path' => $image->store($presentation->imageDirectory(), 'public'),
            'width' => $width,
            'height' => $height,
        ], 201);
    }
}
