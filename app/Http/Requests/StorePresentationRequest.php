<?php

namespace App\Http\Requests;

use App\Enums\AspectRatio;
use App\Enums\SlideKind;
use App\Enums\Theme;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePresentationRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'theme' => ['nullable', Rule::enum(Theme::class)],
            'aspect' => ['nullable', Rule::enum(AspectRatio::class)],
            'slides' => ['sometimes', 'required', 'list', 'max:500'],
            'slides.*.id' => ['required', 'uuid', 'distinct', Rule::unique('slides', 'id')],
            'slides.*.kind' => ['required', Rule::enum(SlideKind::class)],
            'slides.*.content' => ['present', 'array'],
            'slides.*.notes' => ['nullable', 'string', 'max:20000'],
        ];
    }
}
