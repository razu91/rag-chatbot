<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessDocument;
use App\Models\Document;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

class DocumentUploadController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'file' => [
                'required',
                'file',
                'mimes:txt,pdf',
                'max:1024',
            ],
            'title' => [
                'sometimes',
                'required',
                'string',
                'max:255',
            ],
        ]);

        $user = $request->user();

        if ($user->tenant_id === null) {
            return response()->json([
                'message' => 'Your account is not associated with a tenant.',
            ], 403);
        }

        $file = $validated['file'];

        // Validate TXT content before storing.
        if ($file->getMimeType() === 'text/plain') {
            $text = file_get_contents($file->getRealPath());

            if ($text === false || trim($text) === '') {
                return response()->json([
                    'message' => 'The uploaded document must not be empty.',
                    'errors' => [
                        'file' => [
                            'The uploaded document must not be empty.',
                        ],
                    ],
                ], 422);
            }
        }

        $path = null;
        $document = null;

        try {
            $path = $file->store('documents', 'local');

            if ($path === false) {
                throw new RuntimeException(
                    'Unable to store the uploaded document.'
                );
            }

            $document = Document::create([
                'tenant_id' => $user->tenant_id,
                'uploaded_by' => $user->id,
                'title' => $validated['title']
                    ?? pathinfo(
                        $file->getClientOriginalName(),
                        PATHINFO_FILENAME
                    ),
                'original_name' => $file->getClientOriginalName(),
                'file_path' => $path,
                'mime_type' => $file->getMimeType(),
                'status' => 'pending',
            ]);

            ProcessDocument::dispatch($document->id);

            return response()->json([
                'message' => 'Document uploaded successfully and queued for processing.',
                'document' => [
                    'id' => $document->id,
                    'title' => $document->title,
                    'original_name' => $document->original_name,
                    'status' => 'pending',
                ],
            ], 202);

        } catch (Throwable $exception) {
            report($exception);

            if ($document instanceof Document) {
                try {
                    $document->delete();
                } catch (Throwable $cleanupException) {
                    report($cleanupException);

                    Log::warning(
                        'Unable to clean up failed document record.',
                        ['document_id' => $document->id]
                    );
                }
            }

            if (is_string($path) && $path !== '') {
                try {
                    $deleted = Storage::disk('local')->delete($path);

                    if (! $deleted) {
                        Log::warning(
                            'Unable to clean up failed document file.',
                            ['file_path' => $path]
                        );
                    }
                } catch (Throwable $cleanupException) {
                    report($cleanupException);

                    Log::warning(
                        'Exception occurred during document file cleanup.',
                        ['file_path' => $path]
                    );
                }
            }

            return response()->json([
                'message' => 'Unable to upload the document right now.',
            ], 502);
        }
    }
}
