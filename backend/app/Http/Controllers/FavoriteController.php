<?php

namespace App\Http\Controllers;

use App\Models\Favorite;
use App\Models\Product;
use Illuminate\Http\Request;

class FavoriteController extends Controller
{
    // Afficher les favoris du client
    public function index(Request $request)
    {
        return response()->json(
            Favorite::with('product.vendeur:id,name')
                ->where('user_id', $request->user()->id)
                ->whereHas('product')
                ->latest()
                ->get()
        );
    }

    // Ajouter un produit aux favoris
    public function store(Request $request, Product $product)
    {
        abort_if($product->vendeur_id === null, 404);

        $favorite = Favorite::firstOrCreate([
            'user_id' => $request->user()->id,
            'product_id' => $product->id,
        ]);

        return response()->json([
            'message' => 'Produit ajouté aux favoris.',
            'favorite' => $favorite,
        ]);
    }

    // Retirer un produit des favoris
    public function destroy(Request $request, $id)
    {
        Favorite::where('user_id', $request->user()->id)
            ->where('product_id', $id)
            ->delete();

        return response()->json([
            'message' => 'Produit retiré des favoris.',
        ]);
    }
}