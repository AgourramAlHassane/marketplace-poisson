<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    // Afficher le catalogue
    public function index(Request $request)
    {
        $query = Product::with('vendeur:id,name')
    ->withAvg('reviews', 'note')
    ->withCount('reviews')
    ->whereNotNull('vendeur_id');

        if ($request->filled('search')) {
            $query->where(
                'nom',
                'like',
                '%' . $request->input('search') . '%'
            );
        }

        if ($request->filled('categorie')) {
            $query->where(
                'categorie',
                $request->input('categorie')
            );
        }

        $validated = $request->validate([
    'page' => ['sometimes', 'required', 'integer', 'min:1'],
    'per_page' => ['sometimes', 'required', 'integer', 'min:1', 'max:50'],
]);

return response()->json(
    $query->latest()
        ->orderByDesc('id')
        ->paginate((int) ($validated['per_page'] ?? 12))
        ->withQueryString()
);
    }

    // Afficher un produit
    public function show(Product $product)
    {
        abort_if($product->vendeur_id === null, 404);

        return response()->json(
            $product->load('vendeur:id,name')
        );
    }

    // Afficher les produits du vendeur connecté
    public function mesProduits(Request $request)
    {
        return response()->json(
            $request->user()->products()->latest()->get()
        );
    }

    // Ajouter un produit
    public function store(Request $request)
    {
        $validated = $request->validate([
            'nom' => 'required|string|max:255',
            'description' => 'nullable|string|max:2000',
            'categorie' => 'required|string|max:100',
            'prix' => 'required|numeric|min:0.01|max:999999.99|decimal:0,2',
            'stock' => 'required|integer|min:0|max:1000000',
            'image' => 'nullable|url:http,https|max:255',
        ]);

        $product = $request->user()
            ->products()
            ->create($validated);

        return response()->json([
            'message' => 'Produit ajouté avec succès.',
            'product' => $product,
        ], 201);
    }

    // Modifier un produit
    public function update(Request $request, Product $product)
    {
        $this->verifierProprietaire($request, $product);

        $validated = $request->validate([
            'nom' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string|max:2000',
            'categorie' => 'sometimes|required|string|max:100',
            'prix' => 'sometimes|required|numeric|min:0.01|max:999999.99|decimal:0,2',
            'stock' => 'sometimes|required|integer|min:0|max:1000000',
            'image' => 'nullable|url:http,https|max:255',
        ]);

        $product->update($validated);

        return response()->json([
            'message' => 'Produit modifié avec succès.',
            'product' => $product,
        ]);
    }

    // Supprimer un produit
    public function destroy(Request $request, Product $product)
    {
        $this->verifierProprietaire($request, $product);

        $product->delete();

        return response()->json([
            'message' => 'Produit supprimé avec succès.',
        ]);
    }

    // Vérifier les droits sur le produit
    private function verifierProprietaire(
        Request $request,
        Product $product
    ): void {
        $user = $request->user();

        if ($user->role === 'admin') {
            return;
        }

        abort_unless(
            $user->role === 'vendeur'
            && $product->vendeur_id == $user->id,
            403,
            'Vous ne pouvez pas gérer ce produit.'
        );
    }
}