<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {
            $table->id();

            // Foreign key to cars table via plate_number
            $table->string('plate_number');
            $table->foreign('plate_number')
                  ->references('plate_number')
                  ->on('cars')
                  ->onDelete('cascade')
                  ->onUpdate('cascade');
            // Personal & login info
            $table->string('full_name');
            $table->string('email')->unique();
            $table->string('phone');
            $table->string('address')->nullable();
            $table->string('password');
            $table->rememberToken();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customers');
    }
};
