<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\Document;
use App\Models\DocumentChunk;
use App\Models\Message;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DemoCleanupCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_deletes_demo_documents_files_and_chat_history_without_affecting_other_tenants(): void
    {
        Storage::fake('local');

        // Create demo tenant and user.
        $demoTenant = Tenant::create([
            'name' => 'Demo Workspace',
            'slug' => 'demo',
        ]);

        $demoUser = User::factory()->create([
            'tenant_id' => $demoTenant->id,
        ]);

        // Create a demo document and its physical file.
        $demoFilePath = 'documents/demo-guide.txt';

        Storage::disk('local')->put(
            $demoFilePath,
            'Demo document content.'
        );

        $demoDocument = Document::create([
            'tenant_id' => $demoTenant->id,
            'uploaded_by' => $demoUser->id,
            'title' => 'Demo Guide',
            'original_name' => 'demo-guide.txt',
            'file_path' => $demoFilePath,
            'mime_type' => 'text/plain',
            'status' => 'completed',
        ]);

        // Create a document chunk.
        $demoChunk = DocumentChunk::create([
            'tenant_id' => $demoTenant->id,
            'document_id' => $demoDocument->id,
            'chunk_index' => 0,
            'content' => 'Demo document content.',
        ]);

        // Create demo conversation and message.
        $demoConversation = Conversation::create([
            'tenant_id' => $demoTenant->id,
            'user_id' => $demoUser->id,
            'title' => 'Demo conversation',
        ]);

        $demoMessage = Message::create([
            'conversation_id' => $demoConversation->id,
            'role' => 'user',
            'content' => 'Explain this document.',
        ]);

        // Create another tenant with its own data.
        $regularTenant = Tenant::create([
            'name' => 'Regular Workspace',
            'slug' => 'regular-workspace',
        ]);

        $regularUser = User::factory()->create([
            'tenant_id' => $regularTenant->id,
        ]);

        $regularFilePath = 'documents/regular-guide.txt';

        Storage::disk('local')->put(
            $regularFilePath,
            'Regular document content.'
        );

        $regularDocument = Document::create([
            'tenant_id' => $regularTenant->id,
            'uploaded_by' => $regularUser->id,
            'title' => 'Regular Guide',
            'original_name' => 'regular-guide.txt',
            'file_path' => $regularFilePath,
            'mime_type' => 'text/plain',
            'status' => 'completed',
        ]);

        $regularConversation = Conversation::create([
            'tenant_id' => $regularTenant->id,
            'user_id' => $regularUser->id,
            'title' => 'Regular conversation',
        ]);

        $regularMessage = Message::create([
            'conversation_id' => $regularConversation->id,
            'role' => 'user',
            'content' => 'Keep my conversation.',
        ]);

        // Execute demo cleanup.
        $this->artisan('demo:cleanup')
            ->expectsOutputToContain('Demo workspace cleaned.')
            ->assertSuccessful();

        // Demo database records should be deleted.
        $this->assertDatabaseMissing('documents', [
            'id' => $demoDocument->id,
        ]);

        $this->assertDatabaseMissing('document_chunks', [
            'id' => $demoChunk->id,
        ]);

        $this->assertDatabaseMissing('conversations', [
            'id' => $demoConversation->id,
        ]);

        $this->assertDatabaseMissing('messages', [
            'id' => $demoMessage->id,
        ]);

        // Demo physical file should be deleted.
        Storage::disk('local')->assertMissing($demoFilePath);

        // Regular tenant data should remain untouched.
        $this->assertDatabaseHas('documents', [
            'id' => $regularDocument->id,
        ]);

        $this->assertDatabaseHas('conversations', [
            'id' => $regularConversation->id,
        ]);

        $this->assertDatabaseHas('messages', [
            'id' => $regularMessage->id,
        ]);

        Storage::disk('local')->assertExists($regularFilePath);
    }

    public function test_it_handles_missing_demo_workspace(): void
    {
        $this->artisan('demo:cleanup')
            ->expectsOutput('Demo workspace does not exist. Nothing to clean.')
            ->assertSuccessful();
    }
}
