import { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation, NavLink } from 'react-router-dom';
import './ParkingSlotSidebar.css';

function ParkingSlotSidebar({ isOpen = true, toggleSidebar }) {
  const navigate = useNavigate();
  const location = useLocation();
  
  useEffect(() => {
    // Check if user is logged in
    const userRole = localStorage.getItem('userRole');
    
    if (!userRole) {
      navigate('/login');
      return;
    }
    
    // Redirect if not admin
    if (userRole !== 'admin') {
      navigate('/agent-dashboard');
      return;
    }
  }, [navigate]);

  return (
    <div className={`user-sidebar ${isOpen ? 'open' : 'closed'}`}>
      <div className="sidebar-header">
        
        <button className="sidebar-toggle" onClick={toggleSidebar}>
          {isOpen ? '◀' : '▶'}
        </button>
      </div>
      
      <nav className="sidebar-nav">
        <Link to="/admin-dashboard" className={`nav-item ${location.pathname === '/admin-dashboard' ? 'active' : ''}`}>
          <span className="nav-icon"><i className="fas fa-home"></i></span>
          {isOpen && <span className="nav-text">Dashboard</span>}
        </Link>
        <Link to="/users/list" className={`nav-item ${location.pathname === '/users/list' ? 'active' : ''}`}>
          <span className="nav-icon">👥</span>
          {isOpen && <span className="nav-text">Manage Users</span>}
        </Link>
        <Link to="/parking/list" className={`nav-item ${location.pathname === '/parking/list' ? 'active' : ''}`}>
          <span className="nav-icon">🅿️</span>
          {isOpen && <span className="nav-text">Manage Parking<br/> Areas</span>}
        </Link>
        <Link to="/users/stats" className={`nav-item ${location.pathname === '/users/stats' ? 'active' : ''}`}>
          <span className="nav-icon">📃</span>
          {isOpen && <span className="nav-text">View Stats/Revenue</span>}
        </Link>
        <NavLink
            to="/users/customer-activity"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            <span className="nav-icon"> <i className="fas fa-user"></i></span>
            {isOpen && <span className="nav-text">Customer Activity</span>}
          </NavLink>
          
      </nav>
    </div>
  );
}

export default ParkingSlotSidebar;
