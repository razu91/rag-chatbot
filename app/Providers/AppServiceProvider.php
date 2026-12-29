<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('api', function (Request $request) {
            $user = $request->user();

            return Limit::perMinute(60)->by(
                $user ? 'api-user:'.$user->id : 'api-ip:'.$request->ip()
            );
        });

        RateLimiter::for('chat', function (Request $request) {
            $user = $request->user();

            if ($user && $user->email === 'demo@ragchatbot.com') {
                return [
                    Limit::perMinute(3)->by(
                        'chat-demo-ip:'.$user->id.':'.$request->ip()
                    ),
                    Limit::perMinute(30)->by(
                        'chat-demo-global:'.$user->id
                    ),
                ];
            }

            return Limit::perMinute(10)->by(
                $user ? 'chat-user:'.$user->id : 'chat-ip:'.$request->ip()
            );
        });

        RateLimiter::for('uploads', function (Request $request) {
            $user = $request->user();

            if ($user && $user->email === 'demo@ragchatbot.com') {
                return [
                    Limit::perMinute(2)->by(
                        'upload-demo-ip:'.$user->id.':'.$request->ip()
                    ),
                    Limit::perMinute(10)->by(
                        'upload-demo-global:'.$user->id
                    ),
                ];
            }

            return Limit::perMinute(5)->by(
                $user ? 'upload-user:'.$user->id : 'upload-ip:'.$request->ip()
            );
        });
    }
}
