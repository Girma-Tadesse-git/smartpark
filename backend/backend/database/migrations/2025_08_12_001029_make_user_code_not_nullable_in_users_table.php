<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Make user_code NOT nullable
        DB::statement("ALTER TABLE users MODIFY COLUMN user_code VARCHAR(255) NOT NULL");
    
        // Add unique index on user_code
        DB::statement("ALTER TABLE users ADD UNIQUE INDEX users_user_code_unique (user_code)");
    }
    
    public function down(): void
    {
        // Drop unique index
        DB::statement("ALTER TABLE users DROP INDEX users_user_code_unique");
    
        // Make user_code nullable again
        DB::statement("ALTER TABLE users MODIFY COLUMN user_code VARCHAR(255) NULL");
    }
    
};
