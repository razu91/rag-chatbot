<?php

namespace Tests\Feature;

use App\Models\DocumentChunk;
use App\Services\Rag\ChunkSearchService;
use App\Services\Rag\FullTextSearchService;
use App\Services\Rag\HybridSearchService;
use Illuminate\Database\Eloquent\Collection;
use Mockery;
use Tests\TestCase;

class HybridSearchServiceTest extends TestCase
{
    private function makeChunk(int $id): DocumentChunk
    {
        $chunk = new DocumentChunk([
            'tenant_id' => 2,
            'document_id' => $id,
            'chunk_index' => 0,
            'content' => "Test content for chunk {$id}",
        ]);

        $chunk->id = $id;

        return $chunk;
    }

    public function test_it_merges_vector_and_full_text_results_without_duplicates(): void
    {
        $chunk13 = $this->makeChunk(13);
        $chunk15 = $this->makeChunk(15);

        $chunk11 = $this->makeChunk(11);

        $vectorSearch = Mockery::mock(ChunkSearchService::class);
        $fullTextSearch = Mockery::mock(FullTextSearchService::class);

        $vectorSearch
            ->shouldReceive('search')
            ->once()
            ->with(2, 'background jobs', 10)
            ->andReturn(new Collection([
                $chunk13,
                $chunk15,
            ]));

        $fullTextSearch
            ->shouldReceive('search')
            ->once()
            ->with(2, 'background jobs', 10)
            ->andReturn(new Collection([
                $this->makeChunk(13),
                $chunk11,
            ]));

        $service = new HybridSearchService(
            $vectorSearch,
            $fullTextSearch,
        );

        $results = $service->search(
            2,
            'background jobs',
            5,
        );

        $this->assertCount(3, $results);

        $this->assertEqualsCanonicalizing(
            [11, 13, 15],
            $results->pluck('id')->all(),
        );
    }

    public function test_it_calculates_rrf_scores_correctly(): void
    {
        $vectorSearch = Mockery::mock(ChunkSearchService::class);
        $fullTextSearch = Mockery::mock(FullTextSearchService::class);

        $vectorSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection([
                $this->makeChunk(13),
                $this->makeChunk(15),
            ]));

        $fullTextSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection([
                $this->makeChunk(13),
                $this->makeChunk(11),
            ]));

        $service = new HybridSearchService(
            $vectorSearch,
            $fullTextSearch,
        );

        $results = $service->search(2, 'background jobs', 5);

        $chunk13 = $results->firstWhere('id', 13);
        $chunk15 = $results->firstWhere('id', 15);
        $chunk11 = $results->firstWhere('id', 11);

        $this->assertEquals(
            (1 / 61) + (1 / 61),
            $chunk13->rrf_score,
        );

        $this->assertEquals(1 / 62, $chunk15->rrf_score);
        $this->assertEquals(1 / 62, $chunk11->rrf_score);

        $this->assertEquals(
            [13, 11, 15],
            $results->pluck('id')->all(),
        );
    }

    public function test_it_respects_the_final_result_limit(): void
    {
        $vectorSearch = Mockery::mock(ChunkSearchService::class);
        $fullTextSearch = Mockery::mock(FullTextSearchService::class);

        $vectorSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection([
                $this->makeChunk(13),
                $this->makeChunk(15),
                $this->makeChunk(11),
            ]));

        $fullTextSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection([
                $this->makeChunk(13),
                $this->makeChunk(11),
                $this->makeChunk(14),
            ]));

        $service = new HybridSearchService(
            $vectorSearch,
            $fullTextSearch,
        );

        $results = $service->search(2, 'background jobs', 3);

        $this->assertCount(3, $results);
    }

    public function test_it_rejects_invalid_tenant_id(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        $service = new HybridSearchService(
            Mockery::mock(ChunkSearchService::class),
            Mockery::mock(FullTextSearchService::class),
        );

        $service->search(0, 'background jobs', 5);
    }

    public function test_it_rejects_empty_search_query(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        $service = new HybridSearchService(
            Mockery::mock(ChunkSearchService::class),
            Mockery::mock(FullTextSearchService::class),
        );

        $service->search(2, '   ', 5);
    }

    public function test_it_rejects_invalid_result_limit(): void
    {
        $service = new HybridSearchService(
            Mockery::mock(ChunkSearchService::class),
            Mockery::mock(FullTextSearchService::class),
        );

        try {
            $service->search(2, 'background jobs', 0);
            $this->fail('Expected InvalidArgumentException for limit 0.');
        } catch (\InvalidArgumentException $exception) {
            $this->assertSame(
                'Search limit must be between 1 and 20.',
                $exception->getMessage(),
            );
        }

        try {
            $service->search(2, 'background jobs', 21);
            $this->fail('Expected InvalidArgumentException for limit 21.');
        } catch (\InvalidArgumentException $exception) {
            $this->assertSame(
                'Search limit must be between 1 and 20.',
                $exception->getMessage(),
            );
        }
    }

    public function test_it_returns_empty_collection_when_no_results_are_found(): void
    {
        $vectorSearch = Mockery::mock(ChunkSearchService::class);
        $fullTextSearch = Mockery::mock(FullTextSearchService::class);

        $vectorSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection());

        $fullTextSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection());

        $service = new HybridSearchService(
            $vectorSearch,
            $fullTextSearch,
        );

        $results = $service->search(2, 'unknown topic', 5);

        $this->assertInstanceOf(Collection::class, $results);
        $this->assertCount(0, $results);
    }

    public function test_it_returns_full_text_results_when_vector_search_is_empty(): void
    {
        $vectorSearch = Mockery::mock(ChunkSearchService::class);
        $fullTextSearch = Mockery::mock(FullTextSearchService::class);

        $vectorSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection());

        $fullTextSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection([
                $this->makeChunk(11),
                $this->makeChunk(13),
            ]));

        $service = new HybridSearchService(
            $vectorSearch,
            $fullTextSearch,
        );

        $results = $service->search(2, 'background jobs', 5);

        $this->assertEquals(
            [11, 13],
            $results->pluck('id')->all(),
        );
    }

    public function test_it_returns_vector_results_when_full_text_search_is_empty(): void
    {
        $vectorSearch = Mockery::mock(ChunkSearchService::class);
        $fullTextSearch = Mockery::mock(FullTextSearchService::class);

        $vectorSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection([
                $this->makeChunk(13),
                $this->makeChunk(15),
            ]));

        $fullTextSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection());

        $service = new HybridSearchService(
            $vectorSearch,
            $fullTextSearch,
        );

        $results = $service->search(2, 'background jobs', 5);

        $this->assertEquals(
            [13, 15],
            $results->pluck('id')->all(),
        );
    }

    public function test_it_combines_ranks_from_both_search_engines(): void
    {
        $vectorSearch = Mockery::mock(ChunkSearchService::class);
        $fullTextSearch = Mockery::mock(FullTextSearchService::class);

        $vectorSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection([
                $this->makeChunk(13),
                $this->makeChunk(15),
            ]));

        $fullTextSearch
            ->shouldReceive('search')
            ->once()
            ->andReturn(new Collection([
                $this->makeChunk(11),
                $this->makeChunk(13),
            ]));

        $service = new HybridSearchService(
            $vectorSearch,
            $fullTextSearch,
        );

        $results = $service->search(2, 'background jobs', 5);

        $chunk13 = $results->firstWhere('id', 13);

        $this->assertEqualsWithDelta(
            (1 / 61) + (1 / 62),
            $chunk13->rrf_score,
            0.000001,
        );

        $this->assertEquals(
            [13, 11, 15],
            $results->pluck('id')->all(),
        );
    }
}
