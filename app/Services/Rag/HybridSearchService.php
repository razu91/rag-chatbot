<?php

namespace App\Services\Rag;

use Illuminate\Database\Eloquent\Collection;
use InvalidArgumentException;

class HybridSearchService
{
    public function __construct(
        private readonly ChunkSearchService $vectorSearch,
        private readonly FullTextSearchService $fullTextSearch,
    ) {}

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

        $candidateLimit = 10;

        $vectorResults = $this->vectorSearch->search(
            $tenantId,
            $query,
            $candidateLimit,
        );

        $fullTextResults = $this->fullTextSearch->search(
            $tenantId,
            $query,
            $candidateLimit,
        );

        $chunks = [];

        foreach ($vectorResults as $index => $chunk) {
            $chunks[$chunk->id] = $chunk;

            $chunk->vector_rank = $index + 1;
            $chunk->fts_rank = null;
        }

        foreach ($fullTextResults as $index => $chunk) {
            if (! isset($chunks[$chunk->id])) {
                $chunks[$chunk->id] = $chunk;
                $chunk->vector_rank = null;
            }

            $chunks[$chunk->id]->fts_rank = $index + 1;
        }

        $rrfConstant = 60;

        foreach ($chunks as $chunk) {
            $score = 0;

            if ($chunk->vector_rank !== null) {
                $score += 1 / ($rrfConstant + $chunk->vector_rank);
            }

            if ($chunk->fts_rank !== null) {
                $score += 1 / ($rrfConstant + $chunk->fts_rank);
            }

            $chunk->rrf_score = $score;
        }

        $sortedChunks = collect(array_values($chunks))
            ->sort(function ($a, $b) {
                return ($b->rrf_score <=> $a->rrf_score)
                    ?: ($a->id <=> $b->id);
            })
            ->take($limit)
            ->values();

        return new Collection($sortedChunks->all());
    }
}
