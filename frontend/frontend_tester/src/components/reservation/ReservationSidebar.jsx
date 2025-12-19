import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import './ReservationSidebar.css';

const ReservationSidebar = ({ isOpen, toggleSidebar }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const toggleSidebarWidth = () => {
    setSidebarOpen(!sidebarOpen);
  };

  return (
    <div className={`slot-sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
      <div className="sidebar-headerr">
        <button 
          className="sidebar-toggle" 
          onClick={toggleSidebarWidth}
        >
          {sidebarOpen ? '←' : '→'}
        </button>
      </div>
      
      <div className="sidebar-content">
        <nav className="sidebar-nav">
          
          
          <NavLink 
            to="/cars" 
            className={({ isActive }) => 
              isActive ? "nav-item active" : "nav-item"
            }
          >
            <span className="nav-icon">🚗</span>
            {sidebarOpen && <span className="nav-text">Manage Cars</span>}
          </NavLink>
          
          <NavLink 
            to="/slots" 
            className={({ isActive }) => 
              isActive ? "nav-item active" : "nav-item"
            }
          >
            <span className="nav-icon">🅿️</span>
            {sidebarOpen && <span className="nav-text">Manage Slots</span>}
          </NavLink>
          <NavLink 
                      to="/reservations" 
                      className={({ isActive }) => 
                        isActive ? "nav-item active" : "nav-item"
                      }
                    >
                      <span className="nav-icon"><i className="fas fa-calendar"></i></span>
                      {sidebarOpen && <span className="nav-text">Manage <br/>Reservations</span>}
            </NavLink>
          
          <NavLink 
            to="/checkins" 
            className={({ isActive }) => 
              isActive ? "nav-item active" : "nav-item"
            }
          >
            <span className="nav-icon">✓</span>
            {sidebarOpen && <span className="nav-text">Check-ins</span>}
          </NavLink>
          
          

          {/* Added Pricing Link */}
          <NavLink
            to="/viewagentprice"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            <span className="nav-icon">💰</span>
            {sidebarOpen && <span className="nav-text">Pricing</span>}
          </NavLink>

          {/* Added Reports Link */}
          <NavLink
            to="/reports"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            <span className="nav-icon">📊</span>
            {sidebarOpen && <span className="nav-text">Reports</span>}
          </NavLink>
        </nav>
        
        <div className="sidebar-footerr">
          <NavLink 
            to="/agent-dashboard" 
            className="nav-item"
          >
            <i className="fas fa-home"></i>
            {sidebarOpen && <span>Agent Dashboard</span>}
          </NavLink>
        </div>
      </div>
    </div>
  );
};

export default ReservationSidebar;
