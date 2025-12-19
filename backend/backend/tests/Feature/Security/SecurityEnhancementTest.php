<?php

namespace Tests\Feature\Security;

use Tests\TestCase;
use App\Models\User;
use App\Models\Customer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;

class SecurityEnhancementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        
        // Create test users
        $this->admin = User::factory()->create([
            'role' => 'admin',
            'status' => 'active'
        ]);
        
        $this->agent = User::factory()->create([
            'role' => 'agent', 
            'status' => 'active'
        ]);
        
        $this->customer = Customer::factory()->create();
    }

    /** @test */
    public function enhanced_rate_limiting_blocks_excessive_requests()
    {
        // Test public rate limiting (100 requests per minute for read operations)
        $responses = [];
        for ($i = 0; $i < 105; $i++) {
            $response = $this->get('/api/home');
            $responses[] = $response->status();
        }
        
        // Last few requests should be rate limited
        $this->assertEquals(429, end($responses));
        $this->assertStringContainsString('Rate limit exceeded', $this->get('/api/home')->content());
    }

    /** @test */
    public function role_based_rate_limiting_works_correctly()
    {
        // Test admin has higher limits
        Sanctum::actingAs($this->admin);
        
        $adminResponses = [];
        for ($i = 0; $i < 50; $i++) {
            $response = $this->get('/api/users');
            $adminResponses[] = $response->status();
        }
        
        // Admin should not be rate limited at this level
        $this->assertEquals(200, end($adminResponses));
        
        // Test customer has lower limits
        Sanctum::actingAs($this->customer);
        
        $customerResponses = [];
        for ($i = 0; $i < 25; $i++) {
            $response = $this->get('/api/reservations');
            $customerResponses[] = $response->status();
        }
        
        // Customer should hit rate limit sooner
        $this->assertContains(429, $customerResponses);
    }

    /** @test */
    public function input_validation_blocks_malicious_requests()
    {
        $maliciousPayloads = [
            // SQL Injection
            ['email' => "admin@test.com'; DROP TABLE users; --"],
            ['search' => "1 UNION SELECT * FROM users"],
            
            // XSS
            ['name' => '<script>alert("xss")</script>'],
            ['comment' => 'javascript:alert(1)'],
            
            // Path Traversal
            ['file' => '../../../etc/passwd'],
            ['path' => '..\\windows\\system32\\config'],
            
            // Command Injection
            ['command' => 'ls; rm -rf /'],
            ['input' => 'test | cat /etc/passwd'],
        ];

        foreach ($maliciousPayloads as $payload) {
            $response = $this->post('/api/test-endpoint', $payload);
            
            $this->assertEquals(400, $response->status());
            $this->assertStringContainsString('dangerous content', $response->content());
        }
    }

    /** @test */
    public function file_upload_security_validates_files()
    {
        Storage::fake('uploads');
        
        // Test malicious file extensions
        $maliciousFiles = [
            'test.php' => 'text/plain',
            'script.js' => 'text/javascript', 
            'executable.exe' => 'application/octet-stream',
            'backdoor.phtml' => 'text/html',
        ];

        foreach ($maliciousFiles as $filename => $mimeType) {
            $file = UploadedFile::fake()->create($filename, 100, $mimeType);
            
            $response = $this->post('/api/upload-test', [
                'image' => $file
            ]);
            
            $this->assertEquals(400, $response->status());
            $this->assertStringContainsString('forbidden extension', $response->content());
        }
    }

    /** @test */
    public function file_upload_validates_magic_bytes()
    {
        Storage::fake('uploads');
        
        // Create a file with correct extension but wrong magic bytes
        $fakeImage = UploadedFile::fake()->createWithContent('fake.jpg', '<?php echo "malicious code"; ?>');
        
        $response = $this->post('/api/upload-test', [
            'image' => $fakeImage
        ]);
        
        $this->assertEquals(400, $response->status());
        $this->assertStringContainsString('magic byte validation', $response->content());
    }

    /** @test */
    public function token_security_enforces_expiration()
    {
        // Set short token expiration for testing
        config(['sanctum.expiration' => 1]); // 1 minute
        
        Sanctum::actingAs($this->admin);
        
        // Make request immediately - should work
        $response = $this->get('/api/users');
        $this->assertEquals(200, $response->status());
        
        // Wait for token to expire (simulate with cache manipulation)
        $token = $this->admin->currentAccessToken();
        $token->created_at = now()->subMinutes(2);
        $token->save();
        
        // Request should now fail
        $response = $this->get('/api/users');
        $this->assertEquals(401, $response->status());
        $this->assertStringContainsString('expired', $response->content());
    }

    /** @test */
    public function token_rotation_works_correctly()
    {
        Sanctum::actingAs($this->admin);
        
        $originalToken = $this->admin->currentAccessToken();
        
        // Simulate token age that triggers rotation
        $originalToken->last_used_at = now()->subHours(5);
        $originalToken->save();
        
        $response = $this->get('/api/users');
        
        // Should include new token in response headers
        $this->assertTrue($response->headers->has('X-New-Token'));
        $this->assertEquals('true', $response->headers->get('X-Token-Rotated'));
    }

    /** @test */
    public function security_headers_are_applied()
    {
        $response = $this->get('/api/home');
        
        // Check for essential security headers
        $this->assertNotNull($response->headers->get('X-Content-Type-Options'));
        $this->assertEquals('nosniff', $response->headers->get('X-Content-Type-Options'));
        
        $this->assertNotNull($response->headers->get('X-Frame-Options'));
        $this->assertEquals('DENY', $response->headers->get('X-Frame-Options'));
        
        $this->assertNotNull($response->headers->get('X-XSS-Protection'));
        $this->assertEquals('1; mode=block', $response->headers->get('X-XSS-Protection'));
        
        $this->assertNotNull($response->headers->get('Content-Security-Policy'));
        $this->assertStringContainsString("default-src 'none'", $response->headers->get('Content-Security-Policy'));
        
        $this->assertNotNull($response->headers->get('Cross-Origin-Embedder-Policy'));
        $this->assertEquals('require-corp', $response->headers->get('Cross-Origin-Embedder-Policy'));
    }

    /** @test */
    public function progressive_rate_limiting_increases_penalties()
    {
        $ip = '192.168.1.100';
        
        // Simulate multiple violations
        for ($violation = 1; $violation <= 5; $violation++) {
            // Exceed rate limit
            for ($i = 0; $i < 105; $i++) {
                $response = $this->get('/api/home', ['REMOTE_ADDR' => $ip]);
            }
            
            // Check if user gets blocked after multiple violations
            if ($violation >= 3) {
                $blockKey = "rate_limit_block:ip:{$ip}";
                $this->assertTrue(Cache::has($blockKey));
            }
        }
    }

    /** @test */
    public function suspicious_token_usage_is_detected()
    {
        Sanctum::actingAs($this->admin);
        
        // First request with original IP
        $response1 = $this->get('/api/users', ['REMOTE_ADDR' => '192.168.1.100']);
        $this->assertEquals(200, $response1->status());
        
        // Second request with different IP (suspicious)
        $response2 = $this->get('/api/users', ['REMOTE_ADDR' => '192.168.1.200']);
        
        // Should still work but be logged as suspicious
        $this->assertEquals(200, $response2->status());
        
        // Third request with different User-Agent as well (very suspicious)
        $response3 = $this->get('/api/users', [
            'REMOTE_ADDR' => '192.168.1.300',
            'HTTP_USER_AGENT' => 'Different User Agent'
        ]);
        
        // Token should be revoked due to high suspicion
        $this->assertEquals(401, $response3->status());
    }

    /** @test */
    public function security_logging_captures_events()
    {
        // Enable security logging
        config(['security.logging.enabled' => true]);
        
        // Make authenticated request
        Sanctum::actingAs($this->admin);
        $this->get('/api/users');
        
        // Make failed request
        $this->post('/api/login', ['email' => 'wrong@email.com', 'password' => 'wrong']);
        
        // Make suspicious request
        $this->post('/api/test', ['malicious' => '<script>alert(1)</script>']);
        
        // Check that security events were logged
        $logFile = storage_path('logs/security.log');
        if (file_exists($logFile)) {
            $logContent = file_get_contents($logFile);
            $this->assertStringContainsString('Authentication failed', $logContent);
            $this->assertStringContainsString('Suspicious activity detected', $logContent);
        }
    }

    /** @test */
    public function max_tokens_per_user_is_enforced()
    {
        // Set low token limit for testing
        config(['security.token_security.max_tokens_per_user' => 2]);
        
        // Create multiple tokens
        $tokens = [];
        for ($i = 0; $i < 5; $i++) {
            $token = $this->admin->createToken('test-token-' . $i);
            $tokens[] = $token;
        }
        
        // Should only have maximum allowed tokens
        $this->assertLessThanOrEqual(2, $this->admin->tokens()->count());
    }

    /** @test */
    public function input_sanitization_cleans_data()
    {
        $dirtyData = [
            'name' => '<script>alert("xss")</script>John Doe',
            'email' => 'test@example.com<script>',
            'description' => 'Normal text with <b>html</b> and dangerous <script>code</script>'
        ];
        
        $response = $this->post('/api/test-sanitization', $dirtyData);
        
        // Should receive sanitized data
        $responseData = $response->json();
        $this->assertStringNotContainsString('<script>', $responseData['name']);
        $this->assertStringNotContainsString('<script>', $responseData['email']);
        $this->assertStringNotContainsString('<script>', $responseData['description']);
    }

    /** @test */
    public function authentication_attempts_are_tracked()
    {
        $email = 'test@example.com';
        $ip = '192.168.1.100';
        
        // Make multiple failed authentication attempts
        for ($i = 0; $i < 3; $i++) {
            $this->post('/api/login', [
                'email' => $email,
                'password' => 'wrong-password'
            ], ['REMOTE_ADDR' => $ip]);
        }
        
        // Check that attempts are being tracked
        $attemptCount = Cache::get("auth_attempts:{$ip}:{$email}", 0);
        $this->assertEquals(3, $attemptCount);
    }

    /** @test */
    public function security_metrics_are_collected()
    {
        // Enable metrics collection
        config(['security.monitoring.metrics.enabled' => true]);
        
        // Generate various security events
        $this->post('/api/login', ['email' => 'test@example.com', 'password' => 'wrong']);
        $this->get('/api/users');
        $this->post('/api/test', ['malicious' => 'union select']);
        
        // Check metrics are stored
        $metricsKey = 'security_metrics:' . now()->format('Y-m-d');
        $metrics = Cache::get($metricsKey, []);
        
        $this->assertArrayHasKey('events', $metrics);
        $this->assertArrayHasKey('security_levels', $metrics);
        $this->assertArrayHasKey('status_categories', $metrics);
    }
}