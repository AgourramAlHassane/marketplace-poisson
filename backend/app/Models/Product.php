<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Product extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'nom',
        'description',
        'categorie',
        'prix',
        'stock',
        'image',
        'vendeur_id',
    ];

    protected $casts = [
        'prix' => 'decimal:2',
        'stock' => 'integer',
    ];

    public function vendeur(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'vendeur_id'
        );
    }
    public function reviews()
{
    return $this->hasMany(Review::class);
}
}