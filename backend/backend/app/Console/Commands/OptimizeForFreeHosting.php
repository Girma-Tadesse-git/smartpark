<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;

class OptimizeForFreeHosting extends Command
{
    /**
     * The name and signature of the console command.
     */
    protected $signature = 'optimize:free-hosting {--clean : Run cleanup operations}';

    /**
     * The console command description.
     */
    protected $description = 'Optimize application for free hosting tiers';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $this->info('🚀 Optimizing Smart Parking System for FREE hosting...');

        // 1. Clear and optimize caches
        $this->optimizeCaches();

        // 2. Optimize database
        $this->optimizeDatabase();

        // 3. Clean up storage
        if ($this->option('clean')) {
            $this->cleanupStorage();
        }

        // 4. Optimize configuration
        $this->optimizeConfiguration();

        // 5. Generate optimized routes and views
        $this->generateOptimizedFiles();

        $this->info('✅ Free hosting optimization completed!');
        
        return 0;
    }

    /**
     * Optimize application caches
     */
    protected function optimizeCaches(): void
    {
        $this->info('📦 Optimizing caches...');

        // Clear all caches first
        $this->call('cache:clear');
        $this->call('config:clear');
        $this->call('route:clear');
        $this->call('view:clear');

        // Rebuild optimized caches
        $this->call('config:cache');
        $this->call('route:cache');
        $this->call('view:cache');

        // Clear and optimize opcache if available
        if (function_exists('opcache_reset')) {
            opcache_reset();
            $this->line('  ✓ OpCache reset');
        }

        $this->line('  ✅ Caches optimized');
    }

    /**
     * Optimize database for free tier limits
     */
    protected function optimizeDatabase(): void
    {
        $this->info('🗄️ Optimizing database...');

        try {
            // Analyze and optimize tables
            $tables = [
                'users', 'cars', 'parking_slots', 'slots', 'reservations',
                'checkins', 'payments', 'parking_prices', 'customers'
            ];

            foreach ($tables as $table) {
                if (DB::getSchemaBuilder()->hasTable($table)) {
                    // For MySQL
                    if (config('database.default') === 'mysql') {
                        DB::statement("OPTIMIZE TABLE {$table}");
                        DB::statement("ANALYZE TABLE {$table}");
                    }
                    $this->line("  ✓ Optimized table: {$table}");
                }
            }

            // Clean up old data to save space
            $this->cleanupOldData();

            $this->line('  ✅ Database optimized');
        } catch (\Exception $e) {
            $this->warn("  ⚠️ Database optimization partially failed: " . $e->getMessage());
        }
    }

    /**
     * Clean up old data to free space
     */
    protected function cleanupOldData(): void
    {
        $this->info('🧹 Cleaning up old data...');

        try {
            // Clean up old job records (keep last 50)
            $jobCount = DB::table('jobs')->count();
            if ($jobCount > 50) {
                $keepIds = DB::table('jobs')
                    ->orderBy('id', 'desc')
                    ->limit(50)
                    ->pluck('id');
                
                DB::table('jobs')->whereNotIn('id', $keepIds)->delete();
                $this->line("  ✓ Cleaned up old job records");
            }

            // Clean up expired cache entries
            DB::table('cache')->where('expiration', '<', now()->timestamp)->delete();
            $this->line("  ✓ Cleaned up expired cache entries");

            // Clean up old failed jobs (older than 7 days)
            if (DB::getSchemaBuilder()->hasTable('failed_jobs')) {
                DB::table('failed_jobs')
                    ->where('failed_at', '<', now()->subDays(7))
                    ->delete();
                $this->line("  ✓ Cleaned up old failed jobs");
            }

            // Clean up expired personal access tokens
            if (DB::getSchemaBuilder()->hasTable('personal_access_tokens')) {
                DB::table('personal_access_tokens')
                    ->where('expires_at', '<', now())
                    ->delete();
                $this->line("  ✓ Cleaned up expired tokens");
            }

            $this->line('  ✅ Data cleanup completed');
        } catch (\Exception $e) {
            $this->warn("  ⚠️ Data cleanup partially failed: " . $e->getMessage());
        }
    }

    /**
     * Clean up storage files
     */
    protected function cleanupStorage(): void
    {
        $this->info('📁 Cleaning up storage...');

        try {
            // Clean up temporary files
            $tempPath = storage_path('app/temp');
            if (File::exists($tempPath)) {
                File::cleanDirectory($tempPath);
                $this->line("  ✓ Cleaned temp directory");
            }

            // Clean up old log files (keep last 3)
            $logPath = storage_path('logs');
            if (File::exists($logPath)) {
                $logFiles = collect(File::files($logPath))
                    ->sortByDesc(function ($file) {
                        return $file->getMTime();
                    });

                if ($logFiles->count() > 3) {
                    $logFiles->skip(3)->each(function ($file) {
                        File::delete($file);
                    });
                    $this->line("  ✓ Cleaned old log files");
                }
            }

            // Clean up compiled views older than 1 day
            $viewsPath = storage_path('framework/views');
            if (File::exists($viewsPath)) {
                $oldViews = collect(File::files($viewsPath))
                    ->filter(function ($file) {
                        return $file->getMTime() < (time() - 86400); // 1 day old
                    });

                foreach ($oldViews as $view) {
                    File::delete($view);
                }
                
                if ($oldViews->count() > 0) {
                    $this->line("  ✓ Cleaned {$oldViews->count()} old compiled views");
                }
            }

            $this->line('  ✅ Storage cleanup completed');
        } catch (\Exception $e) {
            $this->warn("  ⚠️ Storage cleanup partially failed: " . $e->getMessage());
        }
    }

    /**
     * Optimize configuration for production
     */
    protected function optimizeConfiguration(): void
    {
        $this->info('⚙️ Optimizing configuration...');

        // Set memory limit for free tier
        if (config('free-hosting.limits.max_memory_usage')) {
            ini_set('memory_limit', config('free-hosting.limits.max_memory_usage'));
            $this->line("  ✓ Set memory limit to " . config('free-hosting.limits.max_memory_usage'));
        }

        // Set execution time limit
        if (config('free-hosting.limits.max_execution_time')) {
            ini_set('max_execution_time', config('free-hosting.limits.max_execution_time'));
            $this->line("  ✓ Set execution time limit to " . config('free-hosting.limits.max_execution_time') . "s");
        }

        $this->line('  ✅ Configuration optimized');
    }

    /**
     * Generate optimized files
     */
    protected function generateOptimizedFiles(): void
    {
        $this->info('📄 Generating optimized files...');

        // Generate autoloader optimization
        $this->call('optimize');

        // Clear any remaining temporary files
        $this->call('optimize:clear');

        $this->line('  ✅ Optimized files generated');
    }
}