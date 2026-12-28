<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Document;
use App\Models\Message;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;

        if ($tenantId === null) {
            return response()->json([
                'message' => 'Your account is not associated with a tenant.',
            ], 403);
        }

        $documents = Document::query()
            ->where('tenant_id', $tenantId);

        $conversations = Conversation::query()
            ->where('tenant_id', $tenantId)
            ->where('user_id', $user->id);

        $messages = Message::query()
            ->whereHas('conversation', function ($query) use ($tenantId, $user) {
                $query->where('tenant_id', $tenantId)
                    ->where('user_id', $user->id);
            });

        $startDate = now()->subDays(6)->startOfDay();

        $documentActivity = (clone $documents)
            ->where('created_at', '>=', $startDate)
            ->selectRaw('DATE(created_at) as date, COUNT(*) as total')
            ->groupBy('date')
            ->pluck('total', 'date');

        $messageActivity = (clone $messages)
            ->where('created_at', '>=', $startDate)
            ->selectRaw('DATE(created_at) as date, COUNT(*) as total')
            ->groupBy('date')
            ->pluck('total', 'date');

        $activity = collect(range(0, 6))->map(function ($day) use (
            $startDate,
            $documentActivity,
            $messageActivity
        ) {
            $date = $startDate->copy()->addDays($day);

            return [
                'date' => $date->format('Y-m-d'),
                'label' => $date->format('D'),
                'documents' => (int) ($documentActivity[$date->format('Y-m-d')] ?? 0),
                'messages' => (int) ($messageActivity[$date->format('Y-m-d')] ?? 0),
            ];
        });

        return response()->json([
            'stats' => [
                'total_documents' => (clone $documents)->count(),
                'completed_documents' => (clone $documents)
                    ->where('status', 'completed')
                    ->count(),
                'total_conversations' => (clone $conversations)->count(),
                'total_messages' => (clone $messages)->count(),
            ],
            'activity' => $activity,
            'recent_documents' => (clone $documents)
                ->latest()
                ->limit(5)
                ->get(['id', 'title', 'status', 'created_at']),
            'recent_conversations' => (clone $conversations)
                ->withCount('messages')
                ->latest('updated_at')
                ->limit(5)
                ->get(['id', 'title', 'updated_at']),
        ]);
    }
}
