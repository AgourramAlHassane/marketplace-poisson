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
    // Ajouter une quantité au panier
public function store(Request $request)
{
    $validated = $request->validate([
        'product_id' => 'required|integer|exists:products,id',
        'quantite' => 'required|integer|min:1|max:1000000',
    ]);

    return DB::transaction(function () use ($request, $validated) {
        $userId = $request->user()->id;

        User::whereKey($userId)->lockForUpdate()->firstOrFail();

        $product = Product::findOrFail($validated['product_id']);

        $item = CartItem::firstOrNew([
            'user_id' => $userId,
            'product_id' => $product->id,
        ]);

        $quantiteActuelle = (int) $item->quantite;
        $nouvelleQuantite = $quantiteActuelle + (int) $validated['quantite'];

        if (!$product->vendeur_id) {
            return response()->json([
                'message' => 'Ce produit est indisponible.',
            ], 422);
        }

        if ($nouvelleQuantite > $product->stock || $nouvelleQuantite > 1000000) {
            $quantiteAjoutable = max(
                0,
                min((int) $product->stock, 1000000) - $quantiteActuelle
            );

            return response()->json([
                'message' => $quantiteAjoutable > 0
                    ? "Vous avez déjà {$quantiteActuelle} kg dans votre panier. Vous pouvez ajouter au maximum {$quantiteAjoutable} kg."
                    : 'Vous avez déjà atteint la quantité disponible pour ce produit.',
            ], 422);
        }

        $item->quantite = $nouvelleQuantite;
        $item->save();

        return response()->json([
            'message' => 'Panier mis à jour.',
            'item' => $item->load('product'),
        ]);
    });
}

    // Modifier la quantité d’un article du panier
    public function update(Request $request, $id)
    {
        $validated = $request->validate([
            'quantite' => 'required|integer|min:1|max:1000000',
        ]);

        return DB::transaction(function () use ($request, $id, $validated) {
            $userId = $request->user()->id;

            User::whereKey($userId)->lockForUpdate()->firstOrFail();

            $item = CartItem::with('product')
                ->where('user_id', $userId)
                ->findOrFail($id);

            $product = $item->product;

            if (!$product || !$product->vendeur_id ||
                $validated['quantite'] > $product->stock) {
                return response()->json([
                    'message' => 'Produit indisponible ou stock insuffisant.',
                ], 422);
            }

            $item->quantite = $validated['quantite'];
            $item->save();

            return $this->index($request);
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