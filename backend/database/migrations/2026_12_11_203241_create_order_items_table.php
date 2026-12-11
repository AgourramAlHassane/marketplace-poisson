<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_items', function (Blueprint $table) {
            $table->id();

            $table->foreignId('order_id')
                ->constrained('orders')
                ->cascadeOnDelete();

            $table->foreignId('product_id')
                ->constrained('products')
                ->restrictOnDelete();

            $table->foreignId('vendeur_id')
                ->constrained('users')
                ->restrictOnDelete();

            $table->string('nom_produit');

            $table->unsignedInteger('quantite');

            $table->decimal('prix_unitaire', 10, 2);

            $table->decimal('sous_total', 14, 2);

            $table->enum('statut', [
                'en_attente',
                'pret',
            ])->default('en_attente');

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_items');
    }
};