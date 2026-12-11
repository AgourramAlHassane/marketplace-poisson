<?php

namespace App\Http\Controllers;

use App\Models\CartItem;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CartController extends Controller
{
    // Afficher le panier
    public function index(Request $request)
    {
        $items = CartItem::with('product.vendeur:id,name')
            ->where('user_id', $request->user()->id)
            ->get();

        $total = $items->sum(function ($item) {
            return $item->product
                ? $item->quantite * $item->product->prix
                : 0;
        });

        return response()->json([
            'items' => $items,
            'total' => round($total, 2),
        ]);
    }

    // Ajouter ou modifier un produit
    public function store(Request $request)
    {
        $validated = $request->validate([
            'product_id' => 'required|integer|exists:products,id',
            'quantite' => 'required|integer|min:1|max:1000000',
        ]);

        return DB::transaction(function () use ($request, $validated) {
            $userId = $request->user()->id;

            User::whereKey($userId)->lockForUpdate()->firstOrFail();

            $product = Product::findOrFail(
                $validated['product_id']
            );

            if (!$product->vendeur_id ||
                $validated['quantite'] > $product->stock) {
                return response()->json([
                    'message' => 'Produit indisponible ou stock insuffisant.',
                ], 422);
            }

            $item = CartItem::updateOrCreate(
                [
                    'user_id' => $userId,
                    'product_id' => $product->id,
                ],
                [
                    'quantite' => $validated['quantite'],
                ]
            );

            return response()->json([
                'message' => 'Panier mis à jour.',
                'item' => $item->load('product'),
            ]);
        });
    }

    // Supprimer un article du panier
    public function destroy(Request $request, $id)
    {
        return DB::transaction(function () use ($request, $id) {
            $userId = $request->user()->id;

            User::whereKey($userId)->lockForUpdate()->firstOrFail();

            $item = CartItem::where('user_id', $userId)
                ->findOrFail($id);

            $item->delete();

            return response()->json([
                'message' => 'Article retiré du panier.',
            ]);
        });
    }

    // Vider le panier
    public function clear(Request $request)
    {
        return DB::transaction(function () use ($request) {
            $userId = $request->user()->id;

            User::whereKey($userId)->lockForUpdate()->firstOrFail();

            CartItem::where('user_id', $userId)->delete();

            return response()->json([
                'message' => 'Panier vidé.',
            ]);
        });
    }
}