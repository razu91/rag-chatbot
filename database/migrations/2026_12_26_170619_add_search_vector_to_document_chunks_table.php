<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::statement("
            ALTER TABLE document_chunks
            ADD COLUMN search_vector tsvector
            GENERATED ALWAYS AS (
                to_tsvector('english', content)
            ) STORED
        ");

        DB::statement("
            CREATE INDEX document_chunks_search_vector_gin_index
            ON document_chunks
            USING GIN (search_vector)
        ");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::statement("
            DROP INDEX IF EXISTS document_chunks_search_vector_gin_index
        ");

        DB::statement("
            ALTER TABLE document_chunks
            DROP COLUMN IF EXISTS search_vector
        ");
    }
};
