<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\DocumentChunk;
use App\Models\Tenant;
use App\Services\Rag\FullTextSearchService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FullTextSearchServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_finds_chunks_matching_the_search_query(): void
    {
        $tenant = Tenant::create([
            'name' => 'Company A',
            'slug' => 'company-a',
        ]);

        $document = Document::create([
            'tenant_id' => $tenant->id,
            'title' => 'Queue Guide',
            'original_name' => 'queue.txt',
            'status' => 'completed',
        ]);

        $chunk = DocumentChunk::create([
            'tenant_id' => $tenant->id,
            'document_id' => $document->id,
            'chunk_index' => 0,
            'content' => 'Laravel queues process background jobs asynchronously.',
        ]);

        $results = app(FullTextSearchService::class)->search(
            $tenant->id,
            'background jobs',
            5,
        );

        $this->assertCount(1, $results);

        $this->assertSame(
            $chunk->id,
            $results->first()->id,
        );

        $this->assertNotNull($results->first()->rank);
    }


    public function test_it_searches_only_within_the_requested_tenant(): void
    {
        $tenantA = Tenant::create([
            'name' => 'Company A',
            'slug' => 'company-a',
        ]);

        $tenantB = Tenant::create([
            'name' => 'Company B',
            'slug' => 'company-b',
        ]);

        $documentA = Document::create([
            'tenant_id' => $tenantA->id,
            'title' => 'Queue Guide A',
            'original_name' => 'queue-a.txt',
            'status' => 'completed',
        ]);

        $documentB = Document::create([
            'tenant_id' => $tenantB->id,
            'title' => 'Queue Guide B',
            'original_name' => 'queue-b.txt',
            'status' => 'completed',
        ]);

        $chunkA = DocumentChunk::create([
            'tenant_id' => $tenantA->id,
            'document_id' => $documentA->id,
            'chunk_index' => 0,
            'content' => 'Laravel queues process background jobs.',
        ]);

        DocumentChunk::create([
            'tenant_id' => $tenantB->id,
            'document_id' => $documentB->id,
            'chunk_index' => 0,
            'content' => 'Laravel queues process background jobs.',
        ]);

        $results = app(FullTextSearchService::class)->search(
            $tenantA->id,
            'background jobs',
            5,
        );

        $this->assertCount(1, $results);

        $this->assertSame(
            $chunkA->id,
            $results->first()->id,
        );

        $this->assertSame(
            $tenantA->id,
            $results->first()->tenant_id,
        );
    }


    public function test_it_excludes_chunks_from_incomplete_documents(): void
    {
        $tenant = Tenant::create([
            'name' => 'Company A',
            'slug' => 'company-a',
        ]);

        $document = Document::create([
            'tenant_id' => $tenant->id,
            'title' => 'Queue Guide',
            'original_name' => 'queue.txt',
            'status' => 'pending',
        ]);

        DocumentChunk::create([
            'tenant_id' => $tenant->id,
            'document_id' => $document->id,
            'chunk_index' => 0,
            'content' => 'Laravel queues process background jobs.',
        ]);

        $results = app(FullTextSearchService::class)->search(
            $tenant->id,
            'background jobs',
            5,
        );

        $this->assertCount(0, $results);
    }


    public function test_it_returns_empty_collection_when_no_chunks_match(): void
    {
        $tenant = Tenant::create([
            'name' => 'Company A',
            'slug' => 'company-a',
        ]);

        $document = Document::create([
            'tenant_id' => $tenant->id,
            'title' => 'Laravel Guide',
            'original_name' => 'laravel.txt',
            'status' => 'completed',
        ]);

        DocumentChunk::create([
            'tenant_id' => $tenant->id,
            'document_id' => $document->id,
            'chunk_index' => 0,
            'content' => 'Laravel is a PHP web application framework.',
        ]);

        $results = app(FullTextSearchService::class)->search(
            $tenant->id,
            'quantum physics',
            5,
        );

        $this->assertCount(0, $results);

        $this->assertInstanceOf(
            \Illuminate\Database\Eloquent\Collection::class,
            $results,
        );
    }


    public function test_it_rejects_empty_search_queries(): void
    {
        $tenantId = 1;

        $this->expectException(\InvalidArgumentException::class);

        app(FullTextSearchService::class)->search(
            $tenantId,
            '   ',
            5,
        );
    }


    public function test_it_rejects_invalid_tenant_ids(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        app(FullTextSearchService::class)->search(
            0,
            'background jobs',
            5,
        );
    }

    public function test_it_rejects_invalid_search_limits(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        app(FullTextSearchService::class)->search(
            1,
            'background jobs',
            21,
        );
    }


    public function test_it_orders_results_by_relevance_rank(): void
    {
        $tenant = Tenant::create([
            'name' => 'Company A',
            'slug' => 'company-a',
        ]);

        $document = Document::create([
            'tenant_id' => $tenant->id,
            'title' => 'Queue Guide',
            'original_name' => 'queue.txt',
            'status' => 'completed',
        ]);

        DocumentChunk::create([
            'tenant_id' => $tenant->id,
            'document_id' => $document->id,
            'chunk_index' => 0,
            'content' => 'Background jobs are useful.',
        ]);

        DocumentChunk::create([
            'tenant_id' => $tenant->id,
            'document_id' => $document->id,
            'chunk_index' => 1,
            'content' => 'Background jobs process background jobs efficiently.',
        ]);

        $results = app(FullTextSearchService::class)->search(
            $tenant->id,
            'background jobs',
            5,
        );

        $this->assertCount(2, $results);

        $this->assertGreaterThan(
            (float) $results[1]->rank,
            (float) $results[0]->rank,
        );
    }


    public function test_it_respects_the_search_result_limit(): void
    {
        $tenant = Tenant::create([
            'name' => 'Company A',
            'slug' => 'company-a',
        ]);

        $document = Document::create([
            'tenant_id' => $tenant->id,
            'title' => 'Queue Guide',
            'original_name' => 'queue.txt',
            'status' => 'completed',
        ]);

        foreach (range(0, 3) as $index) {
            DocumentChunk::create([
                'tenant_id' => $tenant->id,
                'document_id' => $document->id,
                'chunk_index' => $index,
                'content' => "Background jobs process task number {$index}.",
            ]);
        }

        $results = app(FullTextSearchService::class)->search(
            $tenant->id,
            'background jobs',
            2,
        );

        $this->assertCount(2, $results);
    }

}
