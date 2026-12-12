<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MarketplaceNotification extends Model
{
    protected $fillable = [
        'user_id',
        'titre',
        'message',
        'lue',
    ];

    protected $casts = [
        'lue' => 'boolean',
    ];
}