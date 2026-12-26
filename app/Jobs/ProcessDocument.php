<?php

namespace App\Jobs;

use App\Models\Document;
use App\Services\Rag\DocumentIngestionService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

class ProcessDocument implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    /**
     * Maximum number of attempts.
     */
    public int $tries = 3;

    /**
     * Maximum execution time in seconds.
     */
    public int $timeout = 180;

    /**
     * Delay between retry attempts.
     */
    public array $backoff = [10, 30];

    public function __construct(
        public readonly int $documentId
    ) {}

    public function handle(
        DocumentIngestionService $ingestionService
    ): void {
        $document = Document::find($this->documentId);

        // Document may have been deleted before the job ran.
        if (! $document) {
            return;
        }

        // Avoid unnecessary processing if the job is redelivered.
        if ($document->status === 'completed') {
            return;
        }

        $disk = Storage::disk('local');

        if (! $disk->exists($document->file_path)) {
            throw new RuntimeException(
                "Document file not found: {$document->id}"
            );
        }

        $text = $disk->get($document->file_path);

        if (! is_string($text) || trim($text) === '') {
            throw new RuntimeException(
                "Document contains no readable text: {$document->id}"
            );
        }

        $ingestionService->ingest($document, $text);
    }

    /**
     * Called after all attempts have failed.
     */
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
