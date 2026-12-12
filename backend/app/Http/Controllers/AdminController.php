<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AdminController extends Controller
{
    // Afficher les utilisateurs
    public function users(Request $request)
    {
        $validated = $request->validate([
            'role' => 'nullable|in:client,vendeur,livreur,admin',
        ]);

        $query = User::select(
            'id',
            'name',
            'email',
            'role',
            'disponible',
            'created_at'
        );

        if (!empty($validated['role'])) {
            $query->where('role', $validated['role']);
        }

        return response()->json(
            $query->latest()->get()
        );
    }

    // Créer un compte professionnel
    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email',
            'password' => 'required|string|min:8|confirmed',
            'role' => 'required|in:vendeur,livreur',
        ]);

        $user = new User();

        $user->name = $validated['name'];
        $user->email = $validated['email'];
        $user->password = Hash::make($validated['password']);
        $user->role = $validated['role'];
        $user->disponible = true;

        $user->save();

        return response()->json([
            'message' => 'Compte créé avec succès.',
            'user' => $user,
        ], 201);
    }
}