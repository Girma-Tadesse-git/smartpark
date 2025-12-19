import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaHome, FaCarAlt, FaSignOutAlt, FaChevronLeft, FaChevronRight, FaHistory, FaClipboardList } from 'react-icons/fa';
import authService from '../../services/authService';
import './CustomerSidebar.css';

const CustomerSidebar = ({ activeTab, setActiveTab, onToggle }) => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(true);
  
  const handleLogout = () => {
    try {
      console.log('🔒 Customer logout initiated');
      
      // Use secure clearAuthData from authService
      authService.clearAuthData();
      
      console.log('✅ Customer logout successful');
      navigate('/login');
    } catch (error) {
      console.error('❌ Customer logout error:', error);
      // Fallback: force navigation to login
      navigate('/login');
    }
  };
  
  const toggleSidebar = () => {
    const newState = !isOpen;
    setIsOpen(newState);
    if (onToggle) {
      onToggle(newState);
    }
  };
  
  // Notify parent component of initial state
  useEffect(() => {
    if (onToggle) {
      onToggle(isOpen);
    }
  }, []);

  return (
    <div className={`customer-sidebar ${isOpen ? 'open' : 'closed'}`}>
      <div className="sidebar-header">
        {isOpen && <h3>Navigate</h3>}
        <button 
          className="sidebar-toggle" 
          onClick={toggleSidebar}
        >
          {isOpen ? <FaChevronLeft /> : <FaChevronRight />}
        </button>
      </div>
      <div className="sidebar-menu">
        <button 
          className={activeTab === 'dashboard' ? 'active' : ''}
          onClick={() => {
            setActiveTab('dashboard');
            navigate('/customer-dashboard');
          }}
        >
          <FaHome className="nav-icon" />
          {isOpen && <span>Dashboard</span>}
        </button>
        <button 
          type="button"
          className={activeTab === 'history' ? 'active' : ''}
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('history');
          }}
        >
          <FaHistory className="nav-icon" />
          {isOpen && <span>View Check-in History</span>}
        </button>
        <button 
          type="button"
          className={activeTab === 'reservationHistory' ? 'active' : ''}
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('reservationHistory');
          }}
        >
          <FaClipboardList className="nav-icon" />
          {isOpen && <span>View Reservation History</span>}
        </button>
        <button 
          className={activeTab === 'reservation' ? 'active' : ''}
          onClick={() => {
            setActiveTab('reservation');
            navigate('/customer-make-reservation');
          }}
        >
          <FaCarAlt className="nav-icon" />
          {isOpen && <span>Make Reservation</span>}
        </button>
        
      </div>
    </div>
  );
};

export default CustomerSidebar;