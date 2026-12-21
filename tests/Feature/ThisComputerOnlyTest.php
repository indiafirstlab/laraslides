<?php

use App\Models\Slide;

it('forbids other devices on the network', function (string $method, string $route) {
    $presentation = Slide::factory()->create()->presentation;

    $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.50'])
        ->call($method, route($route, $presentation))
        ->assertForbidden();

    $this->assertModelExists($presentation);
})->with([
    'library' => ['GET', 'home'],
    'create' => ['POST', 'presentations.store'],
    'editor' => ['GET', 'presentations.edit'],
    'save' => ['PUT', 'presentations.update'],
    'delete' => ['DELETE', 'presentations.destroy'],
    'image upload' => ['POST', 'presentations.images.store'],
    'video upload' => ['POST', 'presentations.videos.store'],
    'print page' => ['GET', 'presentations.print'],
    'import' => ['POST', 'imports.store'],
    'big screen' => ['GET', 'live.show'],
    'new code' => ['PUT', 'live.update'],
]);

it('ignores a forged local address', function () {
    $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.50'])
        ->withHeader('X-Forwarded-For', '127.0.0.1')
        ->get(route('home'))
        ->assertForbidden();
});
