<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Review;
use App\Models\OrderItem;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    // Afficher les avis d'un produit
    public function index(Product $product)
    {
        return response()->json([
            'moyenne' => round(
                $product->reviews()->avg('note') ?? 0,
                1
            ),

            'nombre_avis' => $product->reviews()->count(),

            'avis' => $product->reviews()
                ->with('user:id,name')
                ->latest()
                ->get(),
        ]);
    }

    // Ajouter ou modifier un avis
    public function store(Request $request, Product $product)
    {
        $validated = $request->validate([
            'note' => 'required|numeric|min:1|max:5|decimal:0,1',
            'commentaire' => 'nullable|string|max:1000',
        ]);

        // Vérifier que le client a reçu le produit
        $achatVerifie = OrderItem::where(
                'product_id',
                $product->id
            )
            ->whereHas('order', function ($query) use ($request) {
                $query->where('client_id', $request->user()->id)
                    ->where('statut', 'livree');
            })
            ->exists();

        abort_unless(
            $achatVerifie,
            403,
            'Vous devez avoir reçu ce produit pour publier un avis.'
        );

        $review = Review::updateOrCreate(
            [
                'user_id' => $request->user()->id,
                'product_id' => $product->id,
            ],
            $validated
        );

        return response()->json([
            'message' => 'Avis enregistré avec succès.',
            'review' => $review,
        ]);
    }

    // Supprimer son propre avis
    public function destroy(Request $request, $id)
    {
        Review::where('user_id', $request->user()->id)
            ->where('product_id', $id)
            ->delete();

        return response()->json([
            'message' => 'Avis supprimé.',
        ]);
    }
}