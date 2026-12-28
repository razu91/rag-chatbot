<?php

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\User;
use App\Services\Rag\RagService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use RuntimeException;
use Tests\TestCase;

class ChatApiTest extends TestCase
{
    use RefreshDatabase;

    private function authenticatedUser(?int $tenantId = 1): User
    {
        $tenant = $tenantId === null
            ? null
            : Tenant::create([
                'name' => 'Test Tenant',
                'slug' => 'test-tenant',
            ]);

        $user = User::factory()->create();

        if ($tenant) {
            $user->tenant_id = $tenant->id;
            $user->save();
        }

        $this->actingAs($user, 'sanctum');

        return $user;
    }

    public function test_unauthenticated_user_cannot_access_chat_api(): void
    {
        $this->postJson('/api/chat', [
            'question' => 'What is Laravel?',
            'tenant_id' => 1,
        ])->assertUnauthorized();
    }

    public function test_chat_api_returns_answer_and_sources(): void
    {
        $user = $this->authenticatedUser();

        $this->mock(RagService::class, function ($mock) use ($user) {
            $mock->shouldReceive('answer')
                ->once()
                ->with('What is Laravel?', $user->tenant_id)
                ->andReturn([
                    'answer' => 'Laravel is a PHP framework.',
                    'sources' => [
                        [
                            'chunk_id' => 10,
                            'document_id' => 1,
                            'content' => 'Laravel is a PHP framework.',
                        ],
                    ],
                ]);
        });

        $response = $this->postJson('/api/chat', [
            'question' => 'What is Laravel?',
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('answer', 'Laravel is a PHP framework.')
            ->assertJsonPath('sources.0.document_id', 1)
            ->assertJsonPath('user_message.role', 'user')
            ->assertJsonPath('assistant_message.role', 'assistant');

        $this->assertDatabaseCount('conversations', 1);
        $this->assertDatabaseCount('messages', 2);
    }

    public function test_chat_api_uses_authenticated_users_tenant(): void
    {
        $user = $this->authenticatedUser();

        $this->mock(RagService::class, function ($mock) use ($user) {
            $mock->shouldReceive('answer')
                ->once()
                ->with('What is Laravel?', $user->tenant_id)
                ->andReturn([
                    'answer' => 'Laravel is a PHP framework.',
                    'sources' => [],
                ]);
        });

        $this->postJson('/api/chat', [
            'question' => 'What is Laravel?',
            'tenant_id' => 999,
        ])
            ->assertOk()
            ->assertJsonPath('answer', 'Laravel is a PHP framework.');
    }

    public function test_chat_api_rejects_missing_question(): void
    {
        $this->authenticatedUser();

        $this->postJson('/api/chat', [
            'tenant_id' => 1,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('question');
    }

    public function test_chat_api_rejects_user_without_tenant(): void
    {
        $this->authenticatedUser(null);

        $this->postJson('/api/chat', [
            'question' => 'What is Laravel?',
        ])
            ->assertForbidden()
            ->assertJsonPath(
                'message',
                'Your account is not associated with a tenant.'
            );
    }

    public function test_chat_api_does_not_expose_internal_exception_details(): void
    {
        $user = $this->authenticatedUser();

        $this->mock(RagService::class, function ($mock) use ($user) {
            $mock->shouldReceive('answer')
                ->once()
                ->with('What is Laravel?', $user->tenant_id)
                ->andThrow(new RuntimeException(
                    'Sensitive database connection details'
                ));
        });

        $this->postJson('/api/chat', [
            'question' => 'What is Laravel?',
        ])
            ->assertStatus(502)
            ->assertJsonPath(
                'message',
                'Unable to generate an answer right now.'
            )
            ->assertDontSee('Sensitive database connection details');
    }

    public function test_user_can_list_their_conversations(): void
    {
        $user = $this->authenticatedUser();

        $conversation = $user->conversations()->create([
            'tenant_id' => $user->tenant_id,
            'title' => 'What is Laravel?',
        ]);

        $conversation->messages()->create([
            'role' => 'user',
            'content' => 'What is Laravel?',
        ]);

        $this->getJson('/api/conversations')
            ->assertOk()
            ->assertJsonPath('conversations.0.id', $conversation->id)
            ->assertJsonPath('conversations.0.title', 'What is Laravel?')
            ->assertJsonPath('conversations.0.messages_count', 1);
    }

    public function test_user_can_view_their_conversation_messages(): void
    {
        $user = $this->authenticatedUser();

        $conversation = $user->conversations()->create([
            'tenant_id' => $user->tenant_id,
            'title' => 'Laravel discussion',
        ]);

        $conversation->messages()->createMany([
            [
                'role' => 'user',
                'content' => 'What is Laravel?',
            ],
            [
                'role' => 'assistant',
                'content' => 'Laravel is a PHP framework.',
                'sources' => [],
            ],
        ]);

        $this->getJson("/api/conversations/{$conversation->id}")
            ->assertOk()
            ->assertJsonPath('conversation.id', $conversation->id)
            ->assertJsonCount(2, 'conversation.messages')
            ->assertJsonPath(
                'conversation.messages.1.content',
                'Laravel is a PHP framework.'
            );
    }

    public function test_user_cannot_view_another_users_conversation(): void
    {
        $owner = $this->authenticatedUser();

        $conversation = $owner->conversations()->create([
            'tenant_id' => $owner->tenant_id,
            'title' => 'Private conversation',
        ]);

        $otherUser = User::factory()->create([
            'tenant_id' => $owner->tenant_id,
        ]);

        $this->actingAs($otherUser, 'sanctum');

        $this->getJson("/api/conversations/{$conversation->id}")
            ->assertNotFound();
    }


    public function test_user_can_rename_their_conversation(): void
    {
        $user = $this->authenticatedUser();

        $conversation = $user->conversations()->create([
            'tenant_id' => $user->tenant_id,
            'title' => 'Old title',
        ]);

        $this->patchJson("/api/conversations/{$conversation->id}", [
            'title' => 'New title',
        ])
            ->assertOk()
            ->assertJsonPath(
                'message',
                'Conversation renamed successfully.'
            )
            ->assertJsonPath(
                'conversation.title',
                'New title'
            );

        $this->assertDatabaseHas('conversations', [
            'id' => $conversation->id,
            'title' => 'New title',
        ]);
    }

    public function test_user_cannot_rename_another_users_conversation(): void
    {
        $owner = $this->authenticatedUser();

        $conversation = $owner->conversations()->create([
            'tenant_id' => $owner->tenant_id,
            'title' => 'Private conversation',
        ]);

        $otherUser = User::factory()->create([
            'tenant_id' => $owner->tenant_id,
        ]);

        $this->actingAs($otherUser, 'sanctum');

        $this->patchJson("/api/conversations/{$conversation->id}", [
            'title' => 'Unauthorized rename',
        ])->assertNotFound();
    }

    public function test_user_can_delete_their_conversation(): void
    {
        $user = $this->authenticatedUser();

        $conversation = $user->conversations()->create([
            'tenant_id' => $user->tenant_id,
            'title' => 'Conversation to delete',
        ]);

        $conversation->messages()->create([
            'role' => 'user',
            'content' => 'Test message',
        ]);

        $this->deleteJson("/api/conversations/{$conversation->id}")
            ->assertOk()
            ->assertJsonPath(
                'message',
                'Conversation deleted successfully.'
            );

        $this->assertDatabaseMissing('conversations', [
            'id' => $conversation->id,
        ]);

        $this->assertDatabaseMissing('messages', [
            'conversation_id' => $conversation->id,
        ]);
    }

    public function test_user_cannot_delete_another_users_conversation(): void
    {
        $owner = $this->authenticatedUser();

        $conversation = $owner->conversations()->create([
            'tenant_id' => $owner->tenant_id,
            'title' => 'Private conversation',
        ]);

        $otherUser = User::factory()->create([
            'tenant_id' => $owner->tenant_id,
        ]);

        $this->actingAs($otherUser, 'sanctum');

        $this->deleteJson("/api/conversations/{$conversation->id}")
            ->assertNotFound();

        $this->assertDatabaseHas('conversations', [
            'id' => $conversation->id,
        ]);
    }

    public function test_rename_requires_a_valid_title(): void
    {
        $user = $this->authenticatedUser();

        $conversation = $user->conversations()->create([
            'tenant_id' => $user->tenant_id,
            'title' => 'Original title',
        ]);

        $this->patchJson("/api/conversations/{$conversation->id}", [
            'title' => '',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('title');
    }

}
