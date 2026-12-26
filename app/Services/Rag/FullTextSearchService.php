<?php

namespace App\Services\Rag;

use App\Models\DocumentChunk;
use Illuminate\Database\Eloquent\Collection;
use InvalidArgumentException;

class FullTextSearchService
{
    /**
     * Search document chunks using PostgreSQL Full-Text Search.
     *
     * @return Collection<int, DocumentChunk>
     */
    public function search(
        int $tenantId,
        string $query,
        int $limit = 5,
    ): Collection {

        if ($tenantId < 1) {
            throw new InvalidArgumentException(
                'Tenant ID must be greater than zero.'
            );
        }

        if (trim($query) === '') {
            throw new InvalidArgumentException(
                'Search query cannot be empty.'
            );
        }

        if ($limit < 1 || $limit > 20) {
            throw new InvalidArgumentException(
                'Search limit must be between 1 and 20.'
            );
        }

        return DocumentChunk::query()
            ->where('tenant_id', $tenantId)
            ->whereHas('document', function ($query) {
                $query->where('status', 'completed');
            })
            ->whereRaw(
                "search_vector @@ plainto_tsquery('english', ?)",
                [$query]
            )
            ->select('*')
            ->selectRaw(
                "ts_rank(
                    search_vector,
                    plainto_tsquery('english', ?)
                ) AS rank",
                [$query]
            )
            ->orderByDesc('rank')
            ->limit($limit)
            ->get();

    }
}
