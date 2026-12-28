<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Tenant;
use App\Models\User;
use App\Jobs\ProcessDocument;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class DocumentUploadApiTest extends TestCase
{
    use RefreshDatabase;

    private function authenticatedUser(
        ?int $tenantId = null
    ): User {
        $tenant = $tenantId === null
            ? Tenant::create([
                'name' => 'Test Company',
                'slug' => 'test-company',
            ])
            : Tenant::findOrFail($tenantId);

        $user = User::create([
            'name' => 'Test User',
            'email' => uniqid('user_', true).'@example.com',
            'password' => 'password',
        ]);

        $user->tenant_id = $tenant->id;
        $user->save();

        $this->actingAs($user, 'sanctum');

        return $user;
    }

    public function test_unauthenticated_user_cannot_upload_document(): void
    {
        $response = $this->postJson('/api/documents', [
            'file' => UploadedFile::fake()->createWithContent(
                'guide.txt',
                'Laravel is a PHP framework.',
            ),
        ]);

        $response->assertUnauthorized();
    }

    public function test_it_rejects_unsupported_files(): void
    {
        $this->authenticatedUser();

        $response = $this->postJson('/api/documents', [
            'file' => UploadedFile::fake()->create(
                'image.jpg',
                10,
                'image/jpeg',
            ),
        ]);

        $response
            ->assertUnprocessable()
            ->assertJsonValidationErrors('file');
    }

    public function test_it_rejects_users_without_a_tenant(): void
    {
        $user = User::create([
            'name' => 'Tenantless User',
            'email' => 'tenantless@example.com',
            'password' => 'password',
        ]);

        $user->tenant_id = null;
        $user->save();

        $this->actingAs($user, 'sanctum');

        $response = $this->postJson('/api/documents', [
            'file' => UploadedFile::fake()->createWithContent(
                'guide.txt',
                'Laravel is a PHP framework.',
            ),
        ]);

        $response
            ->assertForbidden()
            ->assertJsonPath(
                'message',
                'Your account is not associated with a tenant.',
            );
    }

    public function test_it_uploads_and_queues_a_text_document(): void
    {
        Storage::fake('local');
        Queue::fake();

        $user = $this->authenticatedUser();

        $response = $this->postJson('/api/documents', [
            'title' => 'Laravel Guide',
            'file' => UploadedFile::fake()->createWithContent(
                'laravel.txt',
                'Laravel is a PHP framework.',
            ),
        ]);

        $response
            ->assertStatus(202)
            ->assertJsonPath(
                'message',
                'Document uploaded successfully and queued for processing.',
            )
            ->assertJsonPath('document.title', 'Laravel Guide')
            ->assertJsonPath('document.status', 'pending');

        $this->assertDatabaseHas('documents', [
            'tenant_id' => $user->tenant_id,
            'uploaded_by' => $user->id,
            'title' => 'Laravel Guide',
            'original_name' => 'laravel.txt',
            'status' => 'pending',
        ]);

        $document = Document::query()
            ->where('uploaded_by', $user->id)
            ->firstOrFail();

        Storage::disk('local')->assertExists(
            $document->file_path
        );

        Queue::assertPushed(
            ProcessDocument::class,
            fn (ProcessDocument $job): bool =>
                $job->documentId === $document->id
        );
    }


    public function test_it_rejects_an_empty_text_file(): void
    {
        Storage::fake('local');

        $tenant = Tenant::create([
            'name' => 'Company A',
            'slug' => 'company-a',
        ]);

        $user = new User;
        $user->name = 'Test User';
        $user->email = uniqid('user_', true).'@example.com';
        $user->password = 'password';
        $user->tenant_id = $tenant->id;
        $user->save();

        $this->actingAs($user, 'sanctum');

        $file = UploadedFile::fake()->createWithContent(
            'empty.txt',
            ''
        );

        $response = $this->postJson('/api/documents', [
            'file' => $file,
        ]);

        $response->assertUnprocessable();

        $this->assertDatabaseCount('documents', 0);

        $this->assertSame(
            [],
            Storage::disk('local')->allFiles('documents')
        );
    }

    public function test_it_rejects_files_larger_than_the_upload_limit(): void
    {
        Storage::fake('local');

        $tenant = Tenant::create([
            'name' => 'Company A',
            'slug' => 'company-a',
        ]);

        $user = new User;
        $user->name = 'Test User';
        $user->email = uniqid('user_', true).'@example.com';
        $user->password = 'password';
        $user->tenant_id = $tenant->id;
        $user->save();

        $this->actingAs($user, 'sanctum');

        $file = UploadedFile::fake()->create(
            'large.txt',
            1025,
            'text/plain'
        );

        $this->postJson('/api/documents', [
            'file' => $file,
        ])->assertUnprocessable();

        $this->assertDatabaseCount('documents', 0);

        $this->assertSame(
            [],
            Storage::disk('local')->allFiles('documents')
        );
    }

    public function test_it_uploads_and_queues_a_pdf_document(): void
    {
        Storage::fake('local');
        Queue::fake();

        $user = $this->authenticatedUser();

        $response = $this->postJson('/api/documents', [
            'title' => 'PDF Guide',
            'file' => UploadedFile::fake()->create(
                'guide.pdf',
                10,
                'application/pdf',
            ),
        ]);

        $response
            ->assertStatus(202)
            ->assertJsonPath('document.title', 'PDF Guide')
            ->assertJsonPath('document.status', 'pending');

        $document = Document::query()
            ->where('uploaded_by', $user->id)
            ->firstOrFail();

        Storage::disk('local')->assertExists($document->file_path);

        Queue::assertPushed(
            ProcessDocument::class,
            fn (ProcessDocument $job): bool =>
                $job->documentId === $document->id
        );
    }
}
