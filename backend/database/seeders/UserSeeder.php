<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        // Comptes réservés à la démonstration locale
        if (!app()->environment('local')) {
            return;
        }

        $users = [
            [
                'name' => 'Client Demo',
                'email' => 'client@example.com',
                'role' => 'client',
            ],
            [
                'name' => 'Vendeur Demo',
                'email' => 'vendeur@example.com',
                'role' => 'vendeur',
            ],
            [
                'name' => 'Livreur Demo',
                'email' => 'livreur@example.com',
                'role' => 'livreur',
            ],
            [
                'name' => 'Admin Demo',
                'email' => 'admin@example.com',
                'role' => 'admin',
            ],
        ];

        foreach ($users as $data) {
            $user = User::firstOrNew([
                'email' => $data['email'],
            ]);

            $user->name = $data['name'];
            $user->role = $data['role'];
            $user->password = Hash::make('DemoPoisson2026!');
            $user->save();
        }
    }
}