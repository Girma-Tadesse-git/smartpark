<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Optimize cache table for rate limiting performance
        Schema::table('cache', function (Blueprint $table) {
            // Add index for rate limiting keys
            if (!Schema::hasIndex('cache', 'cache_key_rate_limit_index')) {
                $table->index(['key'], 'cache_key_rate_limit_index');
            }
        });
        
        // Add specific indexes for rate limiting patterns
        // DB::statement('CREATE INDEX IF NOT EXISTS cache_rate_limit_keys ON cache (key) WHERE key LIKE "rate_limit:%"');
        // DB::statement('CREATE INDEX IF NOT EXISTS cache_rate_block_keys ON cache (key) WHERE key LIKE "rate_limit_block:%"');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('cache', function (Blueprint $table) {
            $table->dropIndex('cache_key_rate_limit_index');
        });
        
        // DB::statement('DROP INDEX IF EXISTS cache_rate_limit_keys');
        // DB::statement('DROP INDEX IF EXISTS cache_rate_block_keys');
    }
};