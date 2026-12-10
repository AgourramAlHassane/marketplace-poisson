<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\AuthController;

// Routes publiques : authentification
Route::post('/register', [AuthController::class, 'register'])
    ->middleware('throttle:6,1');

Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:6,1');

// Routes publiques : catalogue
Route::get('/products', [ProductController::class, 'index']);

Route::get('/products/{product}', [ProductController::class, 'show'])
    ->whereNumber('product');

// Routes protégées
Route::middleware('auth:sanctum')->group(function () {

    Route::get('/user', [AuthController::class, 'user']);

    Route::post('/logout', [AuthController::class, 'logout']);

    // Tests des rôles
    Route::get('/client/test', function () {
        return response()->json([
            'message' => 'Espace client'
        ]);
    })->middleware('role:client');

    Route::get('/vendeur/test', function () {
        return response()->json([
            'message' => 'Espace vendeur'
        ]);
    })->middleware('role:vendeur');

    Route::get('/livreur/test', function () {
        return response()->json([
            'message' => 'Espace livreur'
        ]);
    })->middleware('role:livreur');

    Route::get('/admin/test', function () {
        return response()->json([
            'message' => 'Espace administrateur'
        ]);
    })->middleware('role:admin');

    // Gestion des produits par le vendeur
    Route::middleware('role:vendeur')->group(function () {

        Route::get('/vendeur/products', [
            ProductController::class, 'mesProduits'
        ]);

        Route::post('/products', [
            ProductController::class, 'store'
        ]);
    });

    // Modification et suppression des produits
    Route::middleware('role:vendeur,admin')->group(function () {

        Route::put('/products/{product}', [
            ProductController::class, 'update'
        ])->whereNumber('product');

        Route::delete('/products/{product}', [
            ProductController::class, 'destroy'
        ])->whereNumber('product');
    });
});