<?php

use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\ConversationController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\DocumentUploadController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'throttle:api'])->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    Route::post('/chat', ChatController::class)
        ->middleware('throttle:chat');

    Route::post('/documents', DocumentUploadController::class)
        ->middleware('throttle:uploads');

    Route::get('/dashboard/stats', DashboardController::class);

    Route::get('/documents', [DocumentController::class, 'index']);
    Route::get('/documents/{id}', [DocumentController::class, 'show'])
        ->whereNumber('id');

    Route::patch('/documents/{id}', [
        DocumentController::class,
        'update',
    ])->whereNumber('id');

    Route::delete('/documents/{id}', [
        DocumentController::class,
        'destroy',
    ])->whereNumber('id');

    Route::get('/conversations', [ConversationController::class, 'index']);

    Route::get('/conversations/{id}', [ConversationController::class, 'show'])
        ->whereNumber('id');

    Route::patch('/conversations/{id}', [
        ConversationController::class,
        'update',
    ])->whereNumber('id');

    Route::delete('/conversations/{id}', [
        ConversationController::class,
        'destroy',
    ])->whereNumber('id');
});
