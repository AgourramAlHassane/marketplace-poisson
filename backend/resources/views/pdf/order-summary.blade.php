<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Commande n°{{ $order->id }}</title>
    <style>
        body { font-family: "DejaVu Sans", sans-serif; font-size: 11px; color: #172536; }
        h1 { margin-bottom: 6px; color: #124c65; }
        h2 { margin-top: 22px; font-size: 13px; }
        p { margin: 5px 0; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th, td { padding: 8px; border-bottom: 1px solid #dce4e9; }
        th { background: #edf5f8; text-align: left; }
        .number { text-align: right; width: 19%; }
        .total { margin-top: 20px; text-align: right; font-size: 15px; }
        .muted { color: #526171; }
    </style>
</head>
<body>
    <p class="muted">Marché de la mer</p>
    <h1>Récapitulatif de commande n°{{ $order->id }}</h1>

    <p><strong>Date de commande :</strong> {{ $order->created_at->format('d/m/Y') }}</p>
    <p><strong>Restaurant :</strong> {{ $order->client->name }}</p>
    <p><strong>Adresse de livraison :</strong> {{ $order->adresse_livraison }}</p>
    <p><strong>Mode de paiement :</strong> Simulation</p>

    @foreach ($order->items->groupBy('vendeur_id') as $items)
        <h2>{{ $items->first()->vendeur->name ?? 'Poissonnier' }}</h2>

        <table>
            <thead>
                <tr>
                    <th>Produit</th>
                    <th class="number">Quantité</th>
                    <th class="number">Prix/kg</th>
                    <th class="number">Sous-total</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($items as $item)
                    <tr>
                        <td>{{ $item->nom_produit }}</td>
                        <td class="number">{{ $item->quantite }} kg</td>
                        <td class="number">{{ number_format((float) $item->prix_unitaire, 2, ',', ' ') }} DH</td>
                        <td class="number">{{ number_format((float) $item->sous_total, 2, ',', ' ') }} DH</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endforeach

    <p class="total">
        <strong>Total : {{ number_format((float) $order->total, 2, ',', ' ') }} DH</strong>
    </p>
</body>
</html>