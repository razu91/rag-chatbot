<?php

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\User;
use App\Services\Rag\RagService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ApiRateLimitTest extends TestCase
{
    use RefreshDatabase;

    private function createUser(string $email = 'user@example.com'): User
    {
        $tenant = Tenant::create([
            'name' => 'Rate Limit Tenant',
            'slug' => 'rate-limit-tenant',
        ]);

        $user = User::factory()->create([
            'email' => $email,
            'tenant_id' => $tenant->id,
        ]);

        $this->actingAs($user, 'sanctum');

        return $user;
    }

    public function test_regular_users_are_rate_limited_on_chat_requests(): void
    {
        $this->createUser();

        $this->mock(RagService::class, function ($mock): void {
            $mock->shouldReceive('answer')
                ->times(10)
                ->andReturn([
                    'answer' => 'Test answer',
                    'sources' => [],
                ]);
        });

        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/chat', [
                'question' => 'Explain Laravel.',
            ])->assertOk();
        }

        $this->postJson('/api/chat', [
            'question' => 'Explain Laravel.',
        ])->assertTooManyRequests();
    }

    public function test_demo_chat_limit_is_shared_across_ips(): void
    {
        $this->createUser('demo@ragchatbot.com');

        $this->mock(RagService::class, function ($mock): void {
            $mock->shouldReceive('answer')
                ->times(3)
                ->andReturn([
                    'answer' => 'Demo answer',
                    'sources' => [],
                ]);
        });

        $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.10'])
            ->postJson('/api/chat', [
                'question' => 'Explain Laravel.',
            ])->assertOk();

        $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.11'])
            ->postJson('/api/chat', [
                'question' => 'Explain Laravel.',
            ])->assertOk();

        $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.12'])
            ->postJson('/api/chat', [
                'question' => 'Explain Laravel.',
            ])->assertOk();

        $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.13'])
            ->postJson('/api/chat', [
                'question' => 'Explain Laravel.',
            ])->assertTooManyRequests();
    }

    public function test_regular_users_are_rate_limited_on_document_uploads(): void
    {
        Storage::fake('local');
        Queue::fake();
        $this->createUser();

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/documents', [
                'file' => UploadedFile::fake()->createWithContent(
                    "guide-{$i}.txt",
                    'Laravel is a PHP framework.',
                ),
            ])->assertStatus(202);
        }

        $this->postJson('/api/documents', [
            'file' => UploadedFile::fake()->createWithContent(
                'guide-extra.txt',
                'Laravel is a PHP framework.',
            ),
        ])->assertTooManyRequests();
    }

    public function test_demo_upload_limit_is_shared_across_ips(): void
    {
        Storage::fake('local');
        Queue::fake();
        $this->createUser('demo@ragchatbot.com');

        foreach (['192.0.2.20', '192.0.2.21'] as $ip) {
            $this->withServerVariables(['REMOTE_ADDR' => $ip])
                ->postJson('/api/documents', [
                    'file' => UploadedFile::fake()->createWithContent(
                        'demo-guide.txt',
                        'Laravel is a PHP framework.',
                    ),
                ])->assertStatus(202);
        }

        $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.22'])
            ->postJson('/api/documents', [
                'file' => UploadedFile::fake()->createWithContent(
                    'demo-guide-extra.txt',
                    'Laravel is a PHP framework.',
                ),
            ])->assertTooManyRequests();
    }
}
