<?php

use Illuminate\Support\Facades\Route;

use App\Http\Controllers\ProductController;

use App\Http\Controllers\AuthController;

Route::get('/products', [ProductController::class, 'index']);

// Routes publiques
Route::post('/register', [AuthController::class, 'register'])
    ->middleware('throttle:6,1');

Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:6,1');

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
});