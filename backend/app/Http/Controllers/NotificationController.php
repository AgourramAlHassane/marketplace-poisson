<?php

namespace App\Http\Controllers;

use App\Models\MarketplaceNotification;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request)
    {
        $query = MarketplaceNotification::where(
            'user_id',
            $request->user()->id
        );

        return response()->json([
            'non_lues' => (clone $query)
                ->where('lue', false)->count(),

            'notifications' => $query->latest()
                ->limit(50)
                ->get(),
        ]);
    }

    public function lire(Request $request, $id)
    {
        $notification = MarketplaceNotification::where(
                'user_id',
                $request->user()->id
            )->findOrFail($id);

        $notification->update([
            'lue' => true,
        ]);

        return response()->json([
            'message' => 'Notification lue.',
        ]);
    }

    public function toutLire(Request $request)
    {
        MarketplaceNotification::where(
            'user_id',
            $request->user()->id
        )->where('lue', false)->update([
            'lue' => true,
        ]);

        return response()->json([
            'message' => 'Toutes les notifications sont lues.',
        ]);
    }
}