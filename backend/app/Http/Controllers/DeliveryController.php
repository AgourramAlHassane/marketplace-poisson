<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\User;
use App\Services\DeliveryService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Models\MarketplaceNotification;

class DeliveryController extends Controller
{
    // Afficher les livreurs
    public function livreurs()
    {
        $livreurs = User::where('role', 'livreur')
            ->select('id', 'name', 'disponible')
            ->orderBy('name')
            ->get();

        return response()->json($livreurs);
    }

    // Afficher les commandes pour l'administrateur
    public function adminOrders()
    {
        return response()->json(
            Order::with([
                'client:id,name',
                'livreur:id,name',
                'items.vendeur:id,name'
            ])->latest()->get()
        );
    }

    // Afficher les livraisons du livreur connecté
    public function mesLivraisons(Request $request)
    {
        $orders = Order::with([
                'client:id,name',
                'items.vendeur:id,name',
            ])
            ->where('livreur_id', $request->user()->id)
            ->latest()
            ->get();

        return response()->json($orders);
    }

    // Attribution manuelle par l'administrateur
    public function assigner(Request $request, Order $order)
    {
        $validated = $request->validate([
            'livreur_id' => 'required|integer|exists:users,id',
        ]);

        $livreur = app(DeliveryService::class)
            ->assignerLivreur(
                $order,
                $validated['livreur_id']
            );

        if (!$livreur) {
            return response()->json([
                'message' => 'Attribution impossible.',
            ], 409);
        }

        return response()->json([
            'message' => 'Livreur attribué avec succès.',
            'livreur' => $livreur->only('id', 'name'),
            'order' => $order->fresh(),
        ]);
    }

    // Relancer les attributions automatiques
    public function attributionAutomatique()
    {
        $nombre = app(DeliveryService::class)
            ->attribuerCommandesEnAttente();

        return response()->json([
            'message' => 'Attribution terminée.',
            'commandes_attribuees' => $nombre,
        ]);
    }

    // Modifier la disponibilité du livreur
    public function disponibilite(Request $request)
    {
        $validated = $request->validate([
            'disponible' => 'required|boolean',
        ]);

        $userId = $request->user()->id;

        DB::transaction(function () use ($validated, $userId) {

            $livreur = User::whereKey($userId)
                ->lockForUpdate()
                ->firstOrFail();

            $livraisonActive = Order::where('livreur_id', $userId)
                ->whereIn('statut', ['prete', 'en_route'])
                ->exists();

            abort_if(
                $livraisonActive && $validated['disponible'],
                409,
                'Vous avez déjà une livraison active.'
            );

            $livreur->disponible = $validated['disponible'];
            $livreur->save();
        }, 3);

        if ($validated['disponible']) {
            app(DeliveryService::class)
                ->attribuerCommandesEnAttente();
        }

        return response()->json([
            'message' => 'Disponibilité mise à jour.',
            'disponible' => (bool) $request->user()
                ->fresh()->disponible,
        ]);
    }

    // Modifier le statut de livraison
    public function updateStatut(
        Request $request,
        Order $order
    ) {
        $validated = $request->validate([
            'statut' => 'required|in:en_route,livree',
        ]);

        $userId = $request->user()->id;

        $order = DB::transaction(function () use (
            $order, $validated, $userId
        ) {

            $order = Order::whereKey($order->id)
                ->lockForUpdate()
                ->firstOrFail();

            abort_unless(
                $order->livreur_id == $userId,
                403,
                'Cette livraison ne vous appartient pas.'
            );

            $nouveauStatut = $validated['statut'];

            $transitions = [
                'prete' => 'en_route',
                'en_route' => 'livree',
            ];

            abort_unless(
                ($transitions[$order->statut] ?? null)
                    === $nouveauStatut,
                409,
                'Transition de statut non autorisée.'
            );

            $order->update([
                'statut' => $nouveauStatut,
            ]);
            $message = $nouveauStatut === 'en_route'
    ? "Votre commande #{$order->id} est en route."
    : "Votre commande #{$order->id} a été livrée.";

MarketplaceNotification::create([
    'user_id' => $order->client_id,
    'titre' => $nouveauStatut === 'en_route'
        ? 'Commande en route'
        : 'Commande livrée',
    'message' => $message,
]);

            // Libérer le livreur après livraison
            if ($nouveauStatut === 'livree') {

                $livreur = User::whereKey($userId)
                    ->lockForUpdate()
                    ->firstOrFail();

                $livreur->disponible = true;
                $livreur->save();
            }

            return $order;
        }, 3);

        // Attribuer une autre commande en attente
        if ($order->statut === 'livree') {
            app(DeliveryService::class)
                ->attribuerCommandesEnAttente();
        }

        return response()->json([
            'message' => 'Statut de livraison mis à jour.',
            'order' => $order->fresh(),
        ]);
    }
}