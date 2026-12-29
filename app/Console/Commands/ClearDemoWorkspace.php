<?php

namespace App\Console\Commands;

use App\Models\Document;
use App\Models\Tenant;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Throwable;

class ClearDemoWorkspace extends Command
{
    protected $signature = 'demo:cleanup';

    protected $description = 'Clear documents and chat history from the shared demo workspace.';

    public function handle(): int
    {
        $tenant = Tenant::query()
            ->where('slug', 'demo')
            ->first();

        if (! $tenant) {
            $this->info('Demo workspace does not exist. Nothing to clean.');

            return self::SUCCESS;
        }

        $documents = $tenant->documents()
            ->get(['id', 'file_path']);

        $disk = Storage::disk('local');

        foreach ($documents as $document) {
            Cache::lock(
                "document:processing:{$document->id}",
                240
            )->block(190, function () use ($document, $disk): void {
                DB::transaction(function () use ($document): void {
                    Document::query()
                        ->whereKey($document->id)
                        ->delete();
                });

                if (! $document->file_path) {
                    return;
                }

                try {
                    if (
                        $disk->exists($document->file_path)
                        && ! $disk->delete($document->file_path)
                    ) {
                        Log::warning(
                            'Unable to delete a demo document file.',
                            ['file_path' => $document->file_path]
                        );
                    }
                } catch (Throwable $exception) {
                    Log::warning('Demo document file cleanup failed.', [
                        'file_path' => $document->file_path,
                        'exception' => $exception->getMessage(),
                    ]);
                }
            });
        }

        // Delete all demo conversations and their messages.
        $tenant->conversations()->delete();

        $this->info(sprintf(
            'Demo workspace cleaned. %d document files processed.',
            $documents->count()
        ));

        return self::SUCCESS;
    }
}
