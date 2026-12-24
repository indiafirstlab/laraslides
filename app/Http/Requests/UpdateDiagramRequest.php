<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateDiagramRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:200'],
            'width' => ['required', 'integer', 'between:640,6000'],
            'height' => ['required', 'integer', 'between:360,6000'],
            'elements' => ['present', 'list', 'max:2000'],
            'elements.*' => ['array'],
            'elements.*.id' => ['required', 'string', 'max:64'],
            'elements.*.type' => ['required', 'string', 'max:32'],
        ];
    }
}
