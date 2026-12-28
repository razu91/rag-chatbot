<?php

namespace Tests\Feature;

use App\Jobs\ProcessDocument;
use App\Models\Document;
use App\Models\Tenant;
use App\Services\Rag\DocumentIngestionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProcessDocumentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config()->set('services.gemini.api_key', 'test-api-key');

        Http::fake([
            '*generativelanguage.googleapis.com/*' => Http::response([
                'embedding' => [
                    'values' => array_fill(0, 1536, 0.01),
                ],
            ], 200),
        ]);
    }

    public function test_it_extracts_pdf_text_and_ingests_it(): void
    {
        Storage::fake('local');

        $tenant = Tenant::create([
            'name' => 'Test Company',
            'slug' => 'test-company',
        ]);

        $document = Document::create([
            'tenant_id' => $tenant->id,
            'title' => 'PDF Guide',
            'original_name' => 'guide.pdf',
            'file_path' => 'documents/guide.pdf',
            'mime_type' => 'application/pdf',
            'status' => 'pending',
        ]);

        Storage::disk('local')->put(
            $document->file_path,
            $this->createPdfWithText(
                'This PDF contains searchable text for RAG ingestion.'
            ),
        );

        $job = new ProcessDocument($document->id);

        $job->handle(app(DocumentIngestionService::class));

        $this->assertSame(
            'completed',
            $document->fresh()->status
        );

        $this->assertDatabaseHas('document_chunks', [
            'document_id' => $document->id,
            'chunk_index' => 0,
        ]);

        $chunk = $document->chunks()->firstOrFail();

        $this->assertStringContainsString(
            'searchable text for RAG ingestion',
            $chunk->content
        );

        Http::assertSentCount(1);
    }

    private function createPdfWithText(string $text): string
    {
        $stream = "BT /F1 12 Tf 20 100 Td ({$text}) Tj ET";

        $objects = [
            1 => '<< /Type /Catalog /Pages 2 0 R >>',
            2 => '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            3 => '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
            4 => '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
            5 => '<< /Length '.strlen($stream)." >>\nstream\n{$stream}\nendstream",
        ];

        $pdf = "%PDF-1.4\n";
        $offsets = [0];

        foreach ($objects as $number => $object) {
            $offsets[$number] = strlen($pdf);
            $pdf .= "{$number} 0 obj\n{$object}\nendobj\n";
        }

        $xrefOffset = strlen($pdf);

        $pdf .= "xref\n0 6\n";
        $pdf .= "0000000000 65535 f \n";

        for ($i = 1; $i <= 5; $i++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }

        $pdf .= "trailer\n";
        $pdf .= "<< /Size 6 /Root 1 0 R >>\n";
        $pdf .= "startxref\n{$xrefOffset}\n%%EOF";

        return $pdf;
    }
}
