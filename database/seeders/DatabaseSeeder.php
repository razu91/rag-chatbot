<?php

namespace Database\Seeders;

use App\Models\Tenant;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $tenant = Tenant::firstOrCreate(
            ['slug' => 'demo'],
            ['name' => 'Demo Workspace'],
        );

        $tenant->users()->updateOrCreate(
            ['email' => 'demo@ragchatbot.com'],
            [
                'name' => 'Demo User',
                'password' => Hash::make('Demo@123456'),
            ],
        );
    }
}
