<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ConversationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->tenant_id === null) {
            return response()->json([
                'message' => 'Your account is not associated with a tenant.',
            ], 403);
        }

        $conversations = $user->conversations()
            ->where('tenant_id', $user->tenant_id)
            ->withCount('messages')
            ->orderByDesc('updated_at')
            ->get(['id', 'title', 'updated_at']);

        return response()->json([
            'conversations' => $conversations,
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $user = $request->user();

        if ($user->tenant_id === null) {
            return response()->json([
                'message' => 'Your account is not associated with a tenant.',
            ], 403);
        }

        $conversation = $user->conversations()
            ->where('tenant_id', $user->tenant_id)
            ->with(['messages' => function ($query) {
                $query->orderBy('id');
            }])
            ->whereKey($id)
            ->first();

        if (! $conversation) {
            return response()->json([
                'message' => 'Conversation not found.',
            ], 404);
        }

        return response()->json([
            'conversation' => $conversation,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'min:1', 'max:100'],
        ]);

        $user = $request->user();

        $conversation = $user->conversations()
            ->where('tenant_id', $user->tenant_id)
            ->whereKey($id)
            ->first();

        if (! $conversation) {
            return response()->json([
                'message' => 'Conversation not found.',
            ], 404);
        }

        $conversation->update([
            'title' => trim($validated['title']),
        ]);

        return response()->json([
            'message' => 'Conversation renamed successfully.',
            'conversation' => $conversation->only([
                'id',
                'title',
                'updated_at',
            ]),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $user = $request->user();

        $conversation = $user->conversations()
            ->where('tenant_id', $user->tenant_id)
            ->whereKey($id)
            ->first();

        if (! $conversation) {
            return response()->json([
                'message' => 'Conversation not found.',
            ], 404);
        }

        $conversation->delete();

        return response()->json([
            'message' => 'Conversation deleted successfully.',
        ]);
    }
}
