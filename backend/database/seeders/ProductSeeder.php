<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Product;

class ProductSeeder extends Seeder
{
    public function run(): void
    {
        Product::firstOrCreate(
            ['nom' => 'Sardines'],
            [
                'prix' => 25,
                'stock' => 100
            ]
        );

        Product::firstOrCreate(
            ['nom' => 'Crevettes'],
            [
                'prix' => 80,
                'stock' => 50
            ]
        );
    }
}