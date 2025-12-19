import { Link, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { authAPI } from '../services/api';
import authService from '../services/authService';
import './Header.css';

function Header() {
  const [isLoading, setIsLoading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  
  //const userName = localStorage.getItem('userName');
  const userRole = localStorage.getItem('userRole');
  //const customerName = localStorage.getItem('customerName');
  const isCustomerLoggedIn = !!localStorage.getItem('customerEmail');
  
  const handleLogout = async () => {
    setIsLoading(true);
    
    try {
      // Call API logout endpoint to invalidate token on server
      await authAPI.logout();
      console.log('✅ Server logout successful');
    } catch (error) {
      console.error('⚠️ Server logout failed:', error);
      // Continue with client-side logout even if server logout fails
    }
    
    try {
      // Stop activity monitoring
      authService.stopActivityMonitoring();
      
      // Clear all authentication data securely
      authService.clearAuthData();
      
      console.log('✅ Client logout successful');
      
      // Redirect to login page
      window.location.href = '/login';
    } catch (error) {
      console.error('❌ Client logout failed:', error);
      // Force redirect even if cleanup fails
      window.location.href = '/login';
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMobileMenu = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };
  
  // const getHomeRoute = () => {
  //   return userRole === 'admin' ? '/admin-dashboard' : '/agent-dashboard';
  // };

  return (
    <header className="app-header">
      <div className="header-container">
        <div className="logo-ccontainer">
          <span className="parking-iconn">P</span>
          <span className="logo-text">Smart Parking</span>
          
          <button 
            className="mobile-menu-toggle" 
            onClick={toggleMobileMenu}
            aria-label="Toggle navigation menu"
          >
            <span className="menu-icon"></span>
          </button>
        </div>
        
        <nav className={`main-nav ${mobileMenuOpen ? 'open' : ''}`}>
          <ul className="nav-links">
            {/* {userRole === 'admin' && (
              <>
                <li><Link to="/admin-dashboard" className={window.location.pathname === '/admin-dashboard' ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>Dashboard</Link></li>
                <li><Link to="/users/list" className={window.location.pathname.includes('/users') ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>Users</Link></li>
                <li><Link to="/parking/list" className={window.location.pathname.includes('/parking') ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>Parking Areas</Link></li>
              </>
            )} */}
            
            {/* {userRole === 'agent' && (
              <>
                <li><Link to="/agent-dashboard" className={window.location.pathname === '/agent-dashboard' ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>Dashboard</Link></li>
                <li><Link to="/cars" className={window.location.pathname.includes('/cars') ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>Cars</Link></li>
                <li><Link to="/slots" className={window.location.pathname.includes('/slots') ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>Parking Areas</Link></li>
                <li><Link to="/viewagentprice" className={window.location.pathname.includes('/viewagentprice') ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>Pricing</Link></li>
                <li><Link to="/checkins" className={window.location.pathname.includes('/checkins') ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>Check-ins</Link></li>
              </>
            )} */}
           <li> <Link to="/owner-landing"  className={location.pathname === '/owner-landing' ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>Home</Link></li>
            <li><Link to="/about" className={location.pathname === '/about' ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>About Us</Link></li>
            <li><Link to="/contact" className={location.pathname === '/contact' ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>Contact</Link></li>
          
          </ul>
        </nav>
        
        <div className="user-section">
          {!userRole && !isCustomerLoggedIn ? (
            <Link to="/login" className="login-link">Login</Link>
          ) : (
            <button 
              className="logout-button"  
              onClick={handleLogout} 
              disabled={isLoading} 
            >
              {isLoading ? 'Logging out...' : 'Logout'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;