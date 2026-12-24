<?php

namespace App\Http\Requests;

use App\Enums\AspectRatio;
use App\Enums\SlideKind;
use App\Enums\Theme;
use App\Models\Presentation;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePresentationRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Presentation $presentation */
        $presentation = $this->route('presentation');

        return [
            'title' => ['required', 'string', 'max:200'],
            'theme' => ['required', Rule::enum(Theme::class)],
            'aspect' => ['sometimes', 'required', Rule::enum(AspectRatio::class)],
            'slides' => ['present', 'list', 'max:500'],
            'slides.*.id' => [
                'required',
                'uuid',
                'distinct',
                Rule::unique('slides', 'id')->whereNot('presentation_id', $presentation->id),
            ],
            'slides.*.kind' => ['required', Rule::enum(SlideKind::class)],
            'slides.*.content' => ['present', 'array'],
            'slides.*.notes' => ['nullable', 'string', 'max:20000'],
        ];
    }
}
