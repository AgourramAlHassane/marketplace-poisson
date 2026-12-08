<?php

use Illuminate\Support\Facades\Route;

Route::get('/products', function () {
    return response()->json([
        [
            'id' => 1,
            'nom' => 'Sardines',
            'prix' => 25,
            'stock' => 100
        ],
        [
            'id' => 2,
            'nom' => 'Crevettes',
            'prix' => 80,
            'stock' => 50
        ]
    ]);
});