<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreImportRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'file' => ['required', 'file', 'extensions:pdf,pptx', 'mimes:pdf,pptx,zip', 'max:102400'],
            'editable' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * Get the error messages for the defined validation rules.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'file.extensions' => 'Choose a .pdf or .pptx file.',
            'file.mimes' => 'This file is not a real PDF or PowerPoint file.',
            'file.max' => 'Choose a file smaller than 100 MB.',
            'file.uploaded' => 'The upload did not finish. Choose a file smaller than 100 MB and try again.',
        ];
    }
}
