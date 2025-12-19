<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     * 
     * Fix the check_in_time column to remove ON UPDATE CURRENT_TIMESTAMP()
     * This prevents the check_in_time from being automatically updated when check_out_time is set
     */
    public function up(): void
    {
        DB::statement("ALTER TABLE check_ins MODIFY COLUMN check_in_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Revert back to the problematic state (not recommended, but for completeness)
        DB::statement("ALTER TABLE check_ins MODIFY COLUMN check_in_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP");
    }
};
