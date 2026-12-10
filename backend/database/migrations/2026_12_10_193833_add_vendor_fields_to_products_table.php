<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->foreignId('vendeur_id')
                ->nullable()
                ->constrained('users')
                ->restrictOnDelete();

            $table->text('description')->nullable();

            $table->string('categorie')->default('Poissons');

            $table->string('image')->nullable();

            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropConstrainedForeignId('vendeur_id');

            $table->dropColumn([
                'description',
                'categorie',
                'image'
            ]);

            $table->dropSoftDeletes();
        });
    }
};