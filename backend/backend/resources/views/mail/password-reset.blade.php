<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reset Your Password - Smart Parking System</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f8f9fa;
        }
        .email-container {
            background: white;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
            overflow: hidden;
        }
        .email-header {
            background: linear-gradient(135deg, #4a90e2 0%, #357abd 100%);
            padding: 30px 20px;
            text-align: center;
            color: white;
        }
        .logo {
            width: 80px;
            height: 80px;
            margin: 0 auto 20px;
            background: white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
        }
        .logo img {
            width: 60px;
            height: 60px;
            object-fit: contain;
        }
        .email-header h1 {
            margin: 0;
            font-size: 28px;
            font-weight: 700;
            text-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        }
        .email-header p {
            margin: 10px 0 0 0;
            font-size: 16px;
            opacity: 0.9;
        }
        .email-body {
            padding: 40px 30px;
        }
        .greeting {
            font-size: 20px;
            font-weight: 600;
            color: #4a90e2;
            margin-bottom: 20px;
        }
        .message {
            font-size: 16px;
            line-height: 1.8;
            margin-bottom: 30px;
            color: #555;
        }
        .reset-button {
            display: inline-block;
            background: linear-gradient(135deg, #4a90e2 0%, #357abd 100%);
            color: white;
            text-decoration: none;
            padding: 15px 30px;
            border-radius: 6px;
            font-weight: 600;
            font-size: 16px;
            box-shadow: 0 4px 12px rgba(74, 144, 226, 0.3);
            transition: all 0.3s ease;
            margin: 20px 0;
        }
        .reset-button:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 16px rgba(74, 144, 226, 0.4);
            color: white;
            text-decoration: none;
        }
        .button-container {
            text-align: center;
            margin: 30px 0;
        }
        .expiry-notice {
            background: #fff3cd;
            border: 1px solid #ffeaa7;
            border-radius: 6px;
            padding: 15px;
            margin: 20px 0;
            color: #856404;
            font-size: 14px;
        }
        .security-notice {
            background: #f8d7da;
            border: 1px solid #f5c6cb;
            border-radius: 6px;
            padding: 15px;
            margin: 20px 0;
            color: #721c24;
            font-size: 14px;
        }
        .email-footer {
            background: #f8f9fa;
            padding: 30px;
            text-align: center;
            border-top: 1px solid #e9ecef;
        }
        .footer-logo {
            margin-bottom: 15px;
        }
        .footer-text {
            color: #6c757d;
            font-size: 14px;
            line-height: 1.5;
            margin-bottom: 10px;
        }
        .copyright {
            color: #495057;
            font-size: 13px;
            font-weight: 600;
            margin-top: 15px;
        }
        .contact-info {
            color: #6c757d;
            font-size: 12px;
            margin-top: 10px;
        }
        .divider {
            height: 1px;
            background: #e9ecef;
            margin: 20px 0;
        }
        @media (max-width: 600px) {
            body {
                padding: 10px;
            }
            .email-body {
                padding: 25px 20px;
            }
            .email-header {
                padding: 25px 15px;
            }
            .email-header h1 {
                font-size: 24px;
            }
            .reset-button {
                display: block;
                text-align: center;
            }
        }
    </style>
</head>
<body>
    <div class="email-container">
        <!-- Header -->
        <div class="email-header">
            <div class="logo">
                <img src="{{ asset('logo.png') }}" alt="Smart Parking System Logo">
            </div>
            <h1>Smart Parking System</h1>
            <p>Secure Password Reset</p>
        </div>

        <!-- Body -->
        <div class="email-body">
            <div class="greeting">Hello {{ $customer->full_name }}!</div>
            
            <div class="message">
                We received a request to reset the password for your Smart Parking System account. 
                If you made this request, please click the button below to reset your password.
            </div>

            <div class="button-container">
                <a href="{{ $resetUrl }}" class="reset-button">Reset My Password</a>
            </div>

            <div class="expiry-notice">
                <strong>⏰ Important:</strong> This password reset link will expire in 60 minutes for security reasons.
            </div>

            <div class="security-notice">
                <strong>🔒 Security Notice:</strong> If you did not request a password reset, please ignore this email. 
                Your account remains secure and no changes have been made.
            </div>

            <div class="divider"></div>

            <div class="message">
                For security reasons, if you're having trouble clicking the button above, 
                you can copy and paste the following link into your browser:
            </div>
            
            <div style="background: #f8f9fa; padding: 15px; border-radius: 4px; word-break: break-all; font-family: monospace; font-size: 12px; color: #495057;">
                {{ $resetUrl }}
            </div>
        </div>

        <!-- Footer -->
        <div class="email-footer">
            <div class="footer-logo">
                <img src="{{ asset('logo.png') }}" alt="Smart Parking System" style="width: 40px; height: 40px;">
            </div>
            
            <div class="footer-text">
                Thank you for using Smart Parking System.<br>
                Making parking management simple and efficient.
            </div>
            
            <div class="copyright">
                © {{ date('Y') }} Smart Parking System. All rights reserved.
            </div>
            
            <div class="contact-info">
                This email was sent from an automated system. Please do not reply to this email.
            </div>
        </div>
    </div>
</body>
</html>