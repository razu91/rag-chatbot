<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Services\Rag\RagService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class ChatController extends Controller
{
    public function __construct(
        private readonly RagService $ragService,
    ) {}

    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'question' => ['required', 'string', 'min:2', 'max:4000'],
            'conversation_id' => ['nullable', 'integer'],
        ]);

        $user = $request->user();

        if ($user->tenant_id === null) {
            return response()->json([
                'message' => 'Your account is not associated with a tenant.',
            ], 403);
        }

        if (! empty($validated['conversation_id'])) {
            $conversation = $user->conversations()
                ->where('tenant_id', $user->tenant_id)
                ->whereKey($validated['conversation_id'])
                ->first();

            if (! $conversation) {
                return response()->json([
                    'message' => 'Conversation not found.',
                ], 404);
            }
        } else {
            $conversation = $user->conversations()->create([
                'tenant_id' => $user->tenant_id,
                'title' => str($validated['question'])->limit(60, ''),
            ]);
        }

        $userMessage = $conversation->messages()->create([
            'role' => 'user',
            'content' => $validated['question'],
        ]);

        try {
            $result = $this->ragService->answer(
                $validated['question'],
                $user->tenant_id,
            );

            $assistantMessage = $conversation->messages()->create([
                'role' => 'assistant',
                'content' => $result['answer'],
                'sources' => $result['sources'],
            ]);

            $conversation->touch();

            return response()->json([
                'conversation_id' => $conversation->id,
                'user_message' => [
                    'id' => $userMessage->id,
                    'role' => $userMessage->role,
                    'content' => $userMessage->content,
                ],
                'assistant_message' => [
                    'id' => $assistantMessage->id,
                    'role' => $assistantMessage->role,
                    'content' => $assistantMessage->content,
                    'sources' => $assistantMessage->sources,
                ],
                'answer' => $assistantMessage->content,
                'sources' => $assistantMessage->sources,
            ]);
        } catch (Throwable $exception) {
            report($exception);

            return response()->json([
                'message' => 'Unable to generate an answer right now.',
                'conversation_id' => $conversation->id,
            ], 502);
        }
    }
}
