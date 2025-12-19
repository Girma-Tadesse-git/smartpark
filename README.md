# 🅿️ Smart Parking System

<p align="center">
  <img src="https://img.shields.io/badge/version-1.0.0-blue.svg" alt="Version">
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License">
  <img src="https://img.shields.io/badge/Laravel-12.0-red.svg" alt="Laravel">
  <img src="https://img.shields.io/badge/React-19.1-61DAFB.svg" alt="React">
  <img src="https://img.shields.io/badge/PHP-8.2+-777BB4.svg" alt="PHP">
  <img src="https://img.shields.io/badge/MySQL-Database-4479A1.svg" alt="MySQL">
</p>

<p align="center">
  A comprehensive, real-time smart parking management system with role-based access control, interactive maps, reservations, and detailed analytics.
</p>

---

## 📋 Table of Contents

- [About The Project](#about-the-project)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Installation](#backend-installation)
  - [Frontend Installation](#frontend-installation)
- [Usage](#usage)
  - [User Roles](#user-roles)
  - [API Endpoints](#api-endpoints)
- [Project Structure](#project-structure)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgements](#acknowledgements)

---

## 🎯 About The Project

**Smart Parking System** is a full-stack web application designed to streamline parking management for urban areas, commercial buildings, and residential complexes. The system provides real-time parking slot availability, reservation capabilities, check-in/check-out tracking, payment processing, and comprehensive reporting for administrators and agents.

### 🌟 Why Smart Parking System?

- **Reduce Parking Congestion**: Real-time visibility into available parking slots
- **Save Time**: Make reservations in advance and navigate directly to your spot
- **Efficient Management**: Role-based dashboards for admins, agents, and customers
- **Revenue Tracking**: Detailed payment and revenue analytics
- **Scalable Architecture**: Built to handle multiple parking locations and high traffic

---

## ✨ Key Features

### 🔐 Authentication & Authorization
- Secure JWT-based authentication via Laravel Sanctum
- Role-based access control (Admin, Agent, Customer)
- Password reset with email verification using Resend
- Session management with logout from all devices

### 🗺️ Parking Slot Management
- Interactive map integration with **Leaflet.js**
- Create, update, and delete parking areas
- Real-time slot availability tracking
- Image uploads for parking areas via **Cloudinary**
- Geolocation support with latitude/longitude coordinates

### 📅 Reservation System
- Advance booking for parking slots
- Real-time availability checking
- Reservation confirmation and cancellation
- Email notifications for booking confirmations

### 🚗 Vehicle Management
- Car registration with plate number validation
- Customer-vehicle relationship tracking
- Search and autocomplete for registered vehicles
- Registration email notifications

### ⏱️ Check-In/Check-Out
- Quick check-in using plate number or reservation
- Automatic duration and payment calculation
- Today's check-in reports and history

### 💰 Payment & Pricing
- Flexible hourly and reservation pricing
- Per-area price configuration
- Payment history and reports
- Revenue analytics by area

### 📊 Reports & Analytics
- Admin dashboard with comprehensive statistics
- Agent performance reports
- Customer activity tracking
- Revenue analytics and trends
- Real-time updates via **WebSocket (Laravel Reverb)**

### 👥 User Management (Admin)
- Create and manage admin/agent accounts
- User statistics and activity monitoring
- Search and filter capabilities

---

## 🛠️ Technology Stack

### Backend
| Technology | Version | Purpose |
|------------|---------|---------|
| **Laravel** | 12.0 | PHP Framework |
| **PHP** | 8.2+ | Server-side Language |
| **Laravel Sanctum** | 4.0 | API Authentication |
| **Laravel Reverb** | 1.5 | WebSocket Server |
| **MySQL** | 8.0+ | Relational Database |
| **Cloudinary** | 2.0 | Image Storage |
| **Resend** | 0.22.0 | Email Service |

### Frontend
| Technology | Version | Purpose |
|------------|---------|---------|
| **React** | 19.1 | UI Library |
| **Vite** | 6.3 | Build Tool |
| **React Router** | 7.6 | Client-side Routing |
| **Material UI (MUI)** | 7.1 | Component Library |
| **Axios** | 1.9 | HTTP Client |
| **Leaflet** | 1.9 | Interactive Maps |
| **Chart.js** | 4.5 | Data Visualization |
| **Recharts** | 3.1 | React Charts |
| **React Toastify** | 11.0 | Notifications |
| **Pusher.js** | 8.4 | Real-time Events |

---

## 🏗️ System Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│                 │     │                 │     │                 │
│   React App     │◄───►│   Laravel API   │◄───►│     MySQL       │
│   (Frontend)    │     │   (Backend)     │     │   (Database)    │
│                 │     │                 │     │                 │
└─────────────────┘     └────────┬────────┘     └─────────────────┘
                                 │
                    ┌────────────┼────────────┐
                    ▼            ▼            ▼
              ┌──────────┐ ┌──────────┐ ┌──────────┐
              │Cloudinary│ │  Resend  │ │  Reverb  │
              │ (Images) │ │ (Email)  │ │(WebSocket│
              └──────────┘ └──────────┘ └──────────┘
```

---

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed:

- **PHP** >= 8.2
- **Composer** >= 2.0
- **Node.js** >= 18.0
- **npm** >= 9.0
- **MySQL** >= 8.0

### Backend Installation

1. **Navigate to the backend directory:**
   ```bash
   cd backend/backend
   ```

2. **Install PHP dependencies:**
   ```bash
   composer install
   ```

3. **Copy environment file and configure:**
   ```bash
   cp .env.example .env
   ```

4. **Generate application key:**
   ```bash
   php artisan key:generate
   ```

5. **Configure your `.env` file:**
   ```env
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=smart_parking
   DB_USERNAME=your_username
   DB_PASSWORD=your_password

   # Cloudinary (for image uploads)
   CLOUDINARY_URL=cloudinary://...

   # Resend (for emails)
   RESEND_API_KEY=your_resend_api_key
   ```

6. **Run database migrations:**
   ```bash
   php artisan migrate
   ```

7. **Seed the database (optional):**
   ```bash
   php artisan db:seed
   ```

8. **Start the development server:**
   ```bash
   php artisan serve
   ```
   The API will be available at `http://localhost:8000`

9. **Start WebSocket server (for real-time features):**
   ```bash
   php artisan reverb:start
   ```

### Frontend Installation

1. **Navigate to the frontend directory:**
   ```bash
   cd frontend/frontend_tester
   ```

2. **Install Node.js dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env` file:
   ```env
   VITE_API_URL=http://localhost:8000/api
   VITE_WEBSOCKET_HOST=localhost
   VITE_WEBSOCKET_PORT=8080
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   The application will be available at `http://localhost:5173`

5. **Build for production:**
   ```bash
   npm run build
   ```

---

## 📖 Usage

### User Roles

| Role | Access Level | Capabilities |
|------|--------------|--------------|
| **Admin** | Full System | User management, all parking areas, pricing, system-wide reports |
| **Agent** | Assigned Areas | Check-in/out, reservations, car registration, area-specific reports |
| **Customer** | Personal | Make reservations, view history, track vehicles |

### Default Login Flow

1. Navigate to `/login`
2. Enter credentials
3. System redirects to role-appropriate dashboard:
   - Admin → `/admin-dashboard`
   - Agent → `/agent-dashboard`
   - Customer → `/customer-dashboard`

### API Endpoints Overview

#### Authentication
```http
POST /api/login              # User login
POST /api/logout             # User logout
POST /api/forgot-password    # Request password reset
POST /api/reset-password     # Reset password
```

#### Parking Slots (Admin/Agent)
```http
GET  /api/parking-slots              # List all parking slots
POST /api/parking-slots              # Create new parking slot
POST /api/parking-slots/update       # Update parking slot
POST /api/parking-slots/area         # Get slots by area
```

#### Reservations
```http
POST /api/reservations/make          # Create reservation
POST /api/reservations/cancel        # Cancel reservation
POST /api/reservations/agent/active  # Get active reservations
```

#### Check-In/Check-Out
```http
POST /api/check-ins                  # Check in a vehicle
POST /api/check-outs                 # Check out a vehicle
POST /api/today/check-ins            # Today's check-ins
```

#### Payments
```http
POST /api/payment/check-in           # Pay for check-in
POST /api/payment/reservation        # Pay for reservation
POST /api/payments/report            # Payment reports
```

---

## 📁 Project Structure

```
smartparkSystem/
├── backend/
│   └── backend/
│       ├── app/
│       │   ├── Console/         # Artisan commands
│       │   ├── Events/          # Event classes
│       │   ├── Http/
│       │   │   ├── Controllers/ # API controllers
│       │   │   └── Middleware/  # Custom middleware
│       │   ├── Mail/            # Email templates
│       │   ├── Models/          # Eloquent models
│       │   ├── Notifications/   # Notification classes
│       │   └── Services/        # Business logic services
│       ├── config/              # Configuration files
│       ├── database/
│       │   ├── migrations/      # Database migrations
│       │   └── seeders/         # Database seeders
│       ├── routes/
│       │   └── api.php          # API routes
│       └── storage/             # File storage
│
└── frontend/
    └── frontend_tester/
        ├── public/              # Static assets
        └── src/
            ├── assets/          # Images, fonts
            ├── components/      # React components
            │   ├── admin/       # Admin-specific components
            │   ├── auth/        # Authentication components
            │   ├── cars/        # Car management
            │   ├── checkins/    # Check-in/out components
            │   ├── common/      # Shared components
            │   ├── customer/    # Customer components
            │   ├── owner/       # Vehicle owner components
            │   ├── parkingslot/ # Parking slot management
            │   ├── ParkingPrice/# Pricing components
            │   ├── reports/     # Report components
            │   ├── reservation/ # Reservation components
            │   ├── slots/       # Slot management
            │   └── users/       # User management
            ├── config/          # Frontend configuration
            ├── contexts/        # React contexts
            ├── services/        # API service modules
            └── utils/           # Utility functions
```

---

## ⚙️ Environment Variables

### Backend (.env)

| Variable | Description | Required |
|----------|-------------|----------|
| `APP_KEY` | Application encryption key | ✅ |
| `DB_CONNECTION` | Database driver (mysql) | ✅ |
| `DB_HOST` | Database host | ✅ |
| `DB_DATABASE` | Database name | ✅ |
| `DB_USERNAME` | Database user | ✅ |
| `DB_PASSWORD` | Database password | ✅ |
| `CLOUDINARY_URL` | Cloudinary connection string | ⚠️ Optional |
| `RESEND_API_KEY` | Resend API key for emails | ⚠️ Optional |
| `REVERB_APP_ID` | WebSocket app ID | ⚠️ Optional |

### Frontend (.env)

| Variable | Description | Required |
|----------|-------------|----------|
| `VITE_API_URL` | Backend API URL | ✅ |
| `VITE_WEBSOCKET_HOST` | WebSocket server host | ⚠️ Optional |
| `VITE_WEBSOCKET_PORT` | WebSocket server port | ⚠️ Optional |

---

## 🌐 Deployment

### Backend Deployment (Laravel)

The project includes configuration for multiple deployment platforms:

- **Railway** (`railway.json`)
- **Heroku** (`Procfile`, `.env.heroku`)
- **Generic production** (`.env.production`)

Example Railway deployment:
```bash
# Install Railway CLI and deploy
railway login
railway init
railway up
```

### Frontend Deployment

The frontend includes configuration for:

- **Vercel** (`vercel.json`)
- **Netlify** (`netlify.toml`)

Example Netlify deployment:
```bash
# Build and deploy
npm run build
netlify deploy --prod --dir=dist
```

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. **Fork the repository**

2. **Create a feature branch:**
   ```bash
   git checkout -b feature/AmazingFeature
   ```

3. **Commit your changes:**
   ```bash
   git commit -m 'Add some AmazingFeature'
   ```

4. **Push to the branch:**
   ```bash
   git push origin feature/AmazingFeature
   ```

5. **Open a Pull Request**

### Coding Standards

- **Backend**: PSR-12 coding standard (use `composer run-script pint`)
- **Frontend**: ESLint configuration (use `npm run lint`)

---

## 📄 License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgements

- [Laravel](https://laravel.com/) - The PHP Framework for Web Artisans
- [React](https://react.dev/) - A JavaScript library for building user interfaces
- [Leaflet](https://leafletjs.com/) - Open-source JavaScript library for interactive maps
- [Material UI](https://mui.com/) - React UI component library
- [Cloudinary](https://cloudinary.com/) - Cloud-based image management
- [Resend](https://resend.com/) - Email API for developers
- [Chart.js](https://www.chartjs.org/) - Simple yet flexible JavaScript charting

---

## 📞 Contact & Support

For support or inquiries, please use the contact form within the application or create an issue in this repository.

---

<p align="center">
  Made with ❤️ for smarter urban mobility
</p>
