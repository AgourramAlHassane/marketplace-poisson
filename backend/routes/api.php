<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\DeliveryController;
use App\Http\Controllers\FavoriteController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\AdminController;

// Authentification publique
Route::post('/register', [AuthController::class, 'register'])
    ->middleware('throttle:6,1');

Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:6,1');

// Catalogue public
Route::get('/products', [ProductController::class, 'index']);

Route::get('/products/{product}', [
    ProductController::class, 'show'
])->whereNumber('product');

Route::get('/products/{product}/reviews', [
    ReviewController::class, 'index'
])->whereNumber('product');

// Routes protégées
Route::middleware('auth:sanctum')->group(function () {

    Route::get('/user', [AuthController::class, 'user']);

    Route::post('/logout', [AuthController::class, 'logout']);

    // Tableau de bord
    Route::get('/dashboard', [
        DashboardController::class, 'index'
    ]);

    // Notifications
    Route::get('/notifications', [
        NotificationController::class, 'index'
    ]);

    Route::patch('/notifications/read-all', [
        NotificationController::class, 'toutLire'
    ]);

    Route::patch('/notifications/{id}/read', [
        NotificationController::class, 'lire'
    ])->whereNumber('id');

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

    // Espace client
    Route::middleware('role:client')->group(function () {

        // Panier
        Route::get('/cart', [
            CartController::class, 'index'
        ]);

        Route::post('/cart', [
            CartController::class, 'store'
        ]);

        Route::patch('/cart/{id}', [
            CartController::class, 'update'
        ])->whereNumber('id');

        Route::delete('/cart', [
            CartController::class, 'clear'
        ]);

        Route::delete('/cart/{id}', [
            CartController::class, 'destroy'
        ])->whereNumber('id');

        // Commandes
        Route::get('/orders', [
            OrderController::class, 'index'
        ]);

        Route::post('/orders', [
            OrderController::class, 'store'
        ]);

        Route::get('/orders/{order}', [
            OrderController::class, 'show'
        ])->whereNumber('order');

        Route::get('/orders/{order}/pdf', [
            OrderController::class, 'downloadPdf'
        ])->whereNumber('order');

        // Favoris
        Route::get('/favorites', [
            FavoriteController::class, 'index'
        ]);

        Route::post('/favorites/{product}', [
            FavoriteController::class, 'store'
        ])->whereNumber('product');

        Route::delete('/favorites/{id}', [
            FavoriteController::class, 'destroy'
        ])->whereNumber('id');

        // Avis
        Route::post('/products/{product}/reviews', [
            ReviewController::class, 'store'
        ])->whereNumber('product');

        Route::delete('/products/{id}/reviews', [
            ReviewController::class, 'destroy'
        ])->whereNumber('id');
    });

    // Espace vendeur
    Route::middleware('role:vendeur')->group(function () {

        Route::get('/vendeur/products', [
            ProductController::class, 'mesProduits'
        ]);

        Route::post('/products', [
            ProductController::class, 'store'
        ]);

        Route::get('/vendeur/orders', [
            OrderController::class, 'vendeurOrders'
        ]);

        Route::patch('/vendeur/order-items/{item}/prepare', [
            OrderController::class, 'preparer'
        ])->whereNumber('item');
    });

    // Gestion des produits
    Route::middleware('role:vendeur,admin')->group(function () {

        Route::put('/products/{product}', [
            ProductController::class, 'update'
        ])->whereNumber('product');

        Route::delete('/products/{product}', [
            ProductController::class, 'destroy'
        ])->whereNumber('product');
    });

    // Espace livreur
    Route::middleware('role:livreur')->group(function () {

        Route::get('/livreur/livraisons', [
            DeliveryController::class, 'mesLivraisons'
        ]);

        Route::patch('/livreur/disponibilite', [
            DeliveryController::class, 'disponibilite'
        ]);

        Route::patch('/livreur/orders/{order}/statut', [
            DeliveryController::class, 'updateStatut'
        ])->whereNumber('order');
    });

    // Espace administrateur
    Route::middleware('role:admin')->group(function () {

        Route::get('/admin/livreurs', [
            DeliveryController::class, 'livreurs'
        ]);

        Route::get('/admin/orders', [
            DeliveryController::class, 'adminOrders'
        ]);

        Route::patch('/admin/orders/{order}/assigner', [
            DeliveryController::class, 'assigner'
        ])->whereNumber('order');

        Route::post('/admin/attribution-automatique', [
            DeliveryController::class, 'attributionAutomatique'
        ]);

        // Gestion des utilisateurs
        Route::get('/admin/users', [
            AdminController::class, 'users'
        ]);

        Route::post('/admin/users', [
            AdminController::class, 'store'
        ]);
    });
});