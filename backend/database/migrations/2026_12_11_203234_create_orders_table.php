<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();

            $table->foreignId('client_id')
                ->constrained('users')
                ->restrictOnDelete();

            $table->foreignId('livreur_id')
                ->nullable()
                ->constrained('users')
                ->restrictOnDelete();

            $table->decimal('total', 14, 2);

            $table->enum('statut', [
                'confirmee',
                'prete',
                'en_route',
                'livree',
                'annulee',
            ])->default('confirmee');

            $table->string('adresse_livraison');

            $table->enum('statut_paiement', [
                'en_attente',
                'paye',
                'rembourse',
            ])->default('en_attente');

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};