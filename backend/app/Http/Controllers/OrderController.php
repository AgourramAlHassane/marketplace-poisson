<?php

namespace App\Http\Controllers;

use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use App\Services\DeliveryService;
use App\Models\MarketplaceNotification;
use Barryvdh\DomPDF\Facade\Pdf;

class OrderController extends Controller
{
    // Historique des commandes du client
    public function index(Request $request)
    {
        $orders = Order::with('items.vendeur:id,name', 'livreur:id,name')
            ->where('client_id', $request->user()->id)
            ->latest()
            ->get();

        return response()->json($orders);
    }

    // Détails d'une commande
    public function show(Request $request, Order $order)
    {
        abort_unless(
            $order->client_id == $request->user()->id,
            403
        );

        return response()->json(
            $order->load('items.vendeur:id,name', 'livreur:id,name')
        );
    }

    // Confirmer une commande
    public function store(Request $request)
    {
       $validated = $request->validate([
    'adresse_livraison' => 'required|string|max:255',
    'telephone_livraison' => [
        'required',
        'string',
        'max:32',
        'regex:/^\+?[0-9](?:[ -]?[0-9]){6,14}$/D',
    ],
], [
    'telephone_livraison.required' => 'Saisissez un numéro de téléphone pour la livraison.',
    'telephone_livraison.regex' => 'Saisissez un numéro valide, par exemple 06 12 34 56 78 ou +212 6 12 34 56 78.',
]);

        $userId = $request->user()->id;

        $order = DB::transaction(function () use ($validated, $userId) {

            User::whereKey($userId)
                ->lockForUpdate()
                ->firstOrFail();

            $cart = CartItem::where('user_id', $userId)
                ->orderBy('product_id')
                ->lockForUpdate()
                ->get();

            if ($cart->isEmpty()) {
                throw ValidationException::withMessages([
                    'panier' => 'Votre panier est vide.',
                ]);
            }

            $order = Order::create([
                'client_id' => $userId,
                'total' => 0,
                'statut' => 'confirmee',
                'adresse_livraison' => $validated['adresse_livraison'],
                'telephone_livraison' => $validated['telephone_livraison'],
                'statut_paiement' => 'paye',
            ]);

            $totalCentimes = 0;

            foreach ($cart as $item) {

                $product = Product::whereKey($item->product_id)
                    ->lockForUpdate()
                    ->first();

                if (!$product || !$product->vendeur_id) {
                    throw ValidationException::withMessages([
                        'produit' => 'Un produit est indisponible.',
                    ]);
                }

                if ($item->quantite > $product->stock) {
                    throw ValidationException::withMessages([
                        'stock' => "Stock insuffisant pour {$product->nom}.",
                    ]);
                }

                $prixCentimes = (int) round($product->prix * 100);

                $sousTotalCentimes = $prixCentimes * $item->quantite;

                $order->items()->create([
                    'product_id' => $product->id,
                    'vendeur_id' => $product->vendeur_id,
                    'nom_produit' => $product->nom,
                    'quantite' => $item->quantite,
                    'prix_unitaire' => $product->prix,
                    'sous_total' => $sousTotalCentimes / 100,
                    'statut' => 'en_attente',
                ]);

                // Réduction automatique du stock
                $product->decrement('stock', $item->quantite);

                $totalCentimes += $sousTotalCentimes;
            }

            $order->update([
                'total' => $totalCentimes / 100,
            ]);

            // Vider le panier après confirmation
            CartItem::where('user_id', $userId)->delete();

            // Notification du client
            MarketplaceNotification::create([
                'user_id' => $userId,
                'titre' => 'Commande confirmée',
                'message' => "Votre commande #{$order->id} a été confirmée.",
            ]);

            // Notification de chaque vendeur concerné
            $vendeurs = $order->items()
                ->distinct()
                ->pluck('vendeur_id');

            foreach ($vendeurs as $vendeurId) {
                MarketplaceNotification::create([
                    'user_id' => $vendeurId,
                    'titre' => 'Nouvelle commande',
                    'message' => "Vous avez reçu la commande #{$order->id}.",
                ]);
            }

            return $order->load('items');
        }, 3);

        return response()->json([
            'message' => 'Commande confirmée avec succès.',
            'order' => $order,
        ], 201);
    }

    // Commandes reçues par le vendeur
    public function vendeurOrders(Request $request)
    {
        $items = OrderItem::with([
                'order:id,client_id,statut,created_at',
                'order.client:id,name',
            ])
            ->where('vendeur_id', $request->user()->id)
            ->latest()
            ->get();

        return response()->json($items);
    }

    // Marquer un article comme prêt
    public function preparer(Request $request, OrderItem $item)
    {
        abort_unless(
            $item->vendeur_id == $request->user()->id,
            403
        );

        $order = DB::transaction(function () use ($item) {

            $order = Order::whereKey($item->order_id)
                ->lockForUpdate()
                ->firstOrFail();

            abort_unless(
                in_array($order->statut, ['confirmee', 'prete']),
                409,
                'Cette commande ne peut plus être modifiée.'
            );

            $item->update([
                'statut' => 'pret',
            ]);

            $reste = $order->items()
                ->where('statut', '!=', 'pret')
                ->exists();

            if (!$reste) {
                $order->update([
                    'statut' => 'prete',
                ]);
            }

            return $order;
        }, 3);

        // Attribution automatique du livreur
        if ($order->statut === 'prete') {
            app(DeliveryService::class)
                ->attribuerCommandesEnAttente();
        }

        $order->refresh();

        return response()->json([
            'message' => 'Article préparé.',
            'statut_commande' => $order->statut,
            'livreur_id' => $order->livreur_id,
        ]);
    }

    public function downloadPdf(Request $request, Order $order)
    {
        abort_unless(
            (int) $order->client_id === (int) $request->user()->id,
            403
        );

        $order->load(['client:id,name', 'items.vendeur:id,name']);

        return Pdf::loadView('pdf.order-summary', ['order' => $order])
            ->setPaper('a4')
            ->download("commande-{$order->id}.pdf");
    }
}