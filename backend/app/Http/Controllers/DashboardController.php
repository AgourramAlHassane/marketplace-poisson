<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Product;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Favorite;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        // Tableau de bord administrateur
        if ($user->role === 'admin') {

            return response()->json([
                'clients' => User::where('role', 'client')->count(),

                'vendeurs' => User::where('role', 'vendeur')->count(),

                'livreurs' => User::where('role', 'livreur')->count(),

                'produits' => Product::count(),

                'commandes' => Order::count(),

                'commandes_livrees' => Order::where(
                    'statut', 'livree'
                )->count(),

                'commandes_en_attente' => Order::where(
                    'statut', 'prete'
                )->whereNull('livreur_id')->count(),

                'chiffre_affaires_simule' => Order::where(
                    'statut_paiement', 'paye'
                )->where('statut', '!=', 'annulee')->sum('total'),
            ]);
        }

        // Tableau de bord vendeur
        if ($user->role === 'vendeur') {

            $items = OrderItem::where('vendeur_id', $user->id);

            return response()->json([
                'produits' => Product::where(
                    'vendeur_id', $user->id
                )->count(),

                'stock_total' => Product::where(
                    'vendeur_id', $user->id
                )->sum('stock'),

                'produits_stock_faible' => Product::where(
                    'vendeur_id', $user->id
                )->where('stock', '<=', 5)->count(),

                'commandes' => (clone $items)
                    ->distinct()->count('order_id'),

                'articles_a_preparer' => (clone $items)
                    ->where('statut', 'en_attente')
                    ->whereHas('order', function ($query) {
                        $query->where('statut', 'confirmee');
                    })->count(),

                'ventes_simulees' => (clone $items)
                    ->whereHas('order', function ($query) {
                        $query->where('statut_paiement', 'paye')
                            ->where('statut', '!=', 'annulee');
                    })->sum('sous_total'),
            ]);
        }

        // Tableau de bord livreur
        if ($user->role === 'livreur') {

            $orders = Order::where('livreur_id', $user->id);

            return response()->json([
                'disponible' => (bool) $user->disponible,

                'livraisons_total' => (clone $orders)->count(),

                'livraisons_actives' => (clone $orders)
                    ->whereIn('statut', ['prete', 'en_route'])
                    ->count(),

                'livraisons_terminees' => (clone $orders)
                    ->where('statut', 'livree')->count(),
            ]);
        }

        // Tableau de bord client
        if ($user->role === 'client') {

            $orders = Order::where('client_id', $user->id);

            return response()->json([
                'commandes' => (clone $orders)->count(),

                'commandes_en_cours' => (clone $orders)
                    ->whereIn('statut', [
                        'confirmee', 'prete', 'en_route'
                    ])->count(),

                'commandes_livrees' => (clone $orders)
                    ->where('statut', 'livree')->count(),

                'depenses_simulees' => (clone $orders)
                    ->where('statut_paiement', 'paye')
                    ->where('statut', '!=', 'annulee')
                    ->sum('total'),

                'favoris' => Favorite::where('user_id', $user->id)
                    ->whereHas('product')->count(),
            ]);
        }

        abort(403);
    }
}