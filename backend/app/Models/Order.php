<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    protected $fillable = [
        'client_id',
        'livreur_id',
        'total',
        'statut',
        'adresse_livraison',
        'statut_paiement',
        'telephone_livraison',
    ];

    protected $casts = [
        'total' => 'decimal:2',
    ];

    public function client()
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    public function livreur()
    {
        return $this->belongsTo(User::class, 'livreur_id');
    }

    public function items()
    {
        return $this->hasMany(OrderItem::class);
    }
}