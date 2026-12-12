<?php

namespace App\Services;

use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use App\Models\MarketplaceNotification;

class DeliveryService
{
    public function assignerLivreur(
        Order $order,
        ?int $livreurId = null
    ): ?User {
        return DB::transaction(function () use ($order, $livreurId) {

            $order = Order::whereKey($order->id)
                ->lockForUpdate()
                ->firstOrFail();

            // La commande doit être prête et non attribuée
            if ($order->statut !== 'prete' ||
                $order->livreur_id !== null) {
                return null;
            }

            // Rechercher un livreur disponible
            $query = User::where('role', 'livreur')
                ->where('disponible', true);

            if ($livreurId !== null) {
                $query->whereKey($livreurId);
            }

            $livreur = $query->orderBy('id')
                ->lockForUpdate()
                ->first();

            if (!$livreur) {
                return null;
            }

            // Attribuer la commande
            $order->update([
                'livreur_id' => $livreur->id,
            ]);

            // Le livreur devient indisponible
            $livreur->disponible = false;
            $livreur->save();
// Notification du livreur
MarketplaceNotification::create([
    'user_id' => $livreur->id,
    'titre' => 'Nouvelle livraison',
    'message' => "La commande #{$order->id} vous a été attribuée.",
]);

// Notification du client
MarketplaceNotification::create([
    'user_id' => $order->client_id,
    'titre' => 'Livreur attribué',
    'message' => "Un livreur a été attribué à votre commande #{$order->id}.",
]);
            return $livreur;
        }, 3);
    }

    public function attribuerCommandesEnAttente(): int
    {
        $commandes = Order::where('statut', 'prete')
            ->whereNull('livreur_id')
            ->orderBy('id')
            ->get();

        $nombre = 0;

        foreach ($commandes as $commande) {
            if ($this->assignerLivreur($commande)) {
                $nombre++;
            }
        }

        return $nombre;
    }
}