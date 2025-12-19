/**
 * Security Implementation Verification
 * This utility helps verify that all Phase 1 security features are properly implemented
 */

import authService from '../services/authService';
import { validateEmail, validatePassword } from './validation';
import { sanitizeString, sanitizeEmail } from './sanitization';
import { checkRouteAccess } from './routeGuards';

/**
 * Verify authentication service implementation
 */
export const verifyAuthService = () => {
  const tests = [];
  
  try {
    // Test 1: AuthService exists and has required methods
    const requiredMethods = [
      'storeToken', 'getToken', 'clearAuthData', 'isAuthenticated',
      'getUserRole', 'hasRole', 'hasAnyRole', 'getAuthHeader',
      'extendSession', 'startActivityMonitoring', 'stopActivityMonitoring'
    ];
    
    const missingMethods = requiredMethods.filter(method => 
      typeof authService[method] !== 'function'
    );
    
    tests.push({
      name: 'AuthService Methods',
      passed: missingMethods.length === 0,
      details: missingMethods.length === 0 
        ? 'All required methods present' 
        : `Missing methods: ${missingMethods.join(', ')}`
    });

    // Test 2: Token storage constants
    const hasConstants = authService.TOKEN_KEY && authService.TOKEN_EXPIRY_KEY && authService.USER_DATA_KEY;
    tests.push({
      name: 'Storage Constants',
      passed: !!hasConstants,
      details: hasConstants ? 'Storage constants defined' : 'Missing storage constants'
    });

  } catch (error) {
    tests.push({
      name: 'AuthService Import',
      passed: false,
      details: `Error importing authService: ${error.message}`
    });
  }
  
  return tests;
};

/**
 * Verify validation utilities implementation
 */
export const verifyValidation = () => {
  const tests = [];
  
  try {
    // Test email validation
    const emailTest = validateEmail('test@example.com');
    tests.push({
      name: 'Email Validation',
      passed: emailTest.isValid === true,
      details: emailTest.isValid ? 'Email validation working' : 'Email validation failed'
    });

    // Test password validation
    const passwordTest = validatePassword('TestPass123!');
    tests.push({
      name: 'Password Validation',
      passed: passwordTest.isValid === true,
      details: passwordTest.isValid ? 'Password validation working' : 'Password validation failed'
    });

  } catch (error) {
    tests.push({
      name: 'Validation Import',
      passed: false,
      details: `Error importing validation: ${error.message}`
    });
  }
  
  return tests;
};

/**
 * Verify sanitization utilities implementation
 */
export const verifySanitization = () => {
  const tests = [];
  
  try {
    // Test string sanitization
    const sanitizedString = sanitizeString('<script>alert("xss")</script>Hello');
    const isStringSafe = !sanitizedString.includes('<script>');
    tests.push({
      name: 'String Sanitization',
      passed: isStringSafe,
      details: isStringSafe ? 'XSS protection working' : 'XSS protection failed'
    });

    // Test email sanitization
    const sanitizedEmail = sanitizeEmail('  TEST@EXAMPLE.COM  ');
    const isEmailClean = sanitizedEmail === 'test@example.com';
    tests.push({
      name: 'Email Sanitization',
      passed: isEmailClean,
      details: isEmailClean ? 'Email sanitization working' : 'Email sanitization failed'
    });

  } catch (error) {
    tests.push({
      name: 'Sanitization Import',
      passed: false,
      details: `Error importing sanitization: ${error.message}`
    });
  }
  
  return tests;
};

/**
 * Verify route guards implementation
 */
export const verifyRouteGuards = () => {
  const tests = [];
  
  try {
    // Test route access checking
    const publicRouteAccess = checkRouteAccess('/');
    tests.push({
      name: 'Public Route Access',
      passed: publicRouteAccess.allowed === true,
      details: publicRouteAccess.allowed ? 'Public routes accessible' : 'Public route access failed'
    });

    // Test protected route access (should fail when not authenticated)
    const protectedRouteAccess = checkRouteAccess('/admin-dashboard');
    tests.push({
      name: 'Protected Route Access',
      passed: protectedRouteAccess.allowed === false,
      details: protectedRouteAccess.allowed === false ? 'Protected routes secured' : 'Protected route security failed'
    });

  } catch (error) {
    tests.push({
      name: 'Route Guards Import',
      passed: false,
      details: `Error importing route guards: ${error.message}`
    });
  }
  
  return tests;
};

/**
 * Run all security verification tests
 */
export const runSecurityVerification = () => {
  console.log('🔒 Running Security Verification Tests...\n');
  
  const allTests = [
    ...verifyAuthService(),
    ...verifyValidation(),
    ...verifySanitization(),
    ...verifyRouteGuards()
  ];
  
  const passedTests = allTests.filter(test => test.passed);
  const failedTests = allTests.filter(test => !test.passed);
  
  console.log('📊 Test Results:');
  console.log(`✅ Passed: ${passedTests.length}`);
  console.log(`❌ Failed: ${failedTests.length}`);
  console.log(`📈 Success Rate: ${Math.round((passedTests.length / allTests.length) * 100)}%\n`);
  
  if (failedTests.length > 0) {
    console.log('❌ Failed Tests:');
    failedTests.forEach(test => {
      console.log(`  - ${test.name}: ${test.details}`);
    });
    console.log('');
  }
  
  if (passedTests.length === allTests.length) {
    console.log('🎉 All security features verified successfully!');
    console.log('✅ Phase 1 Frontend Security Implementation Complete');
  } else {
    console.log('⚠️ Some security features need attention');
  }
  
  return {
    total: allTests.length,
    passed: passedTests.length,
    failed: failedTests.length,
    tests: allTests,
    allPassed: passedTests.length === allTests.length
  };
};

/**
 * Security checklist for manual verification
 */
export const getSecurityChecklist = () => {
  return [
    {
      category: 'Authentication & Token Management',
      items: [
        'Tokens are stored securely in localStorage with expiration',
        'Token expiration is checked automatically',
        'Sessions extend on user activity',
        'Logout clears all authentication data'
      ]
    },
    {
      category: 'Route Protection & RBAC',
      items: [
        'PrivateRoute component protects authenticated routes',
        'RequireAuth wrapper provides flexible authentication',
        'Role-based components render based on user permissions',
        'Unauthorized page displays for access denied scenarios'
      ]
    },
    {
      category: 'API Request/Response Security',
      items: [
        'Request interceptor automatically attaches tokens',
        'Response interceptor handles 401/403 errors',
        'Automatic logout on token expiration',
        'Request timeout handling implemented'
      ]
    },
    {
      category: 'Input Validation & Sanitization',
      items: [
        'Client-side validation prevents invalid submissions',
        'Email format validation with real-time feedback',
        'Password strength requirements enforced',
        'Input sanitization prevents XSS attacks'
      ]
    }
  ];
};

export default {
  runSecurityVerification,
  verifyAuthService,
  verifyValidation,
  verifySanitization,
  verifyRouteGuards,
  getSecurityChecklist
};