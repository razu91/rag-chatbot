<?php

namespace App\Jobs;

use App\Models\Document;
use App\Services\Rag\DocumentIngestionService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Smalot\PdfParser\Parser;
use Throwable;

class ProcessDocument implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public int $timeout = 180;

    public array $backoff = [10, 30];

    public function __construct(
        public readonly int $documentId
    ) {}

    public function handle(
        DocumentIngestionService $ingestionService
    ): void {
        Cache::lock(
            "document:processing:{$this->documentId}",
            240
        )->block(190, function () use ($ingestionService): void {
            $document = Document::find($this->documentId);

            if (! $document || $document->status === 'completed') {
                return;
            }

            $disk = Storage::disk('local');

            if (! $disk->exists($document->file_path)) {
                throw new RuntimeException(
                    "Document file not found: {$document->id}"
                );
            }

            $content = $disk->get($document->file_path);

            if (! is_string($content) || $content === '') {
                throw new RuntimeException(
                    "Document file is empty: {$document->id}"
                );
            }

            if ($document->mime_type === 'application/pdf') {
                $parser = new Parser();

                $pdf = $parser->parseContent($content);

                $text = $pdf->getText();
            } else {
                $text = $content;
            }

            if (! is_string($text) || trim($text) === '') {
                throw new RuntimeException(
                    "Document contains no readable text: {$document->id}"
                );
            }

            $ingestionService->ingest($document, $text);
        });
    }

    public function failed(?Throwable $exception): void
    {
        $document = Document::find($this->documentId);

        if ($document && $document->status !== 'completed') {
            $document->update([
                'status' => 'failed',
            ]);
        }

        Log::error('Document processing job failed.', [
            'document_id' => $this->documentId,
            'exception' => $exception?->getMessage(),
        ]);
    }
}
