import { useEffect, useState } from 'react';
import { useNavigate, NavLink, Routes, Route } from 'react-router-dom';
import { userService, parkingSlotService } from '../services/api';
import TodayRevenue from './TodayRevenue';
import './AdminDashboard.css';


function AdminDashboard() {
  const [stats, setStats] = useState({
    totalUsers: 'Loading...',
    activeUsers: 'Loading...',
    agents: 'Loading...',
    totalParkingSlots: 'Loading...',
    availableParkingSlots: 'Loading...'
  });
  const [loading, setLoading] = useState(false); // Changed to false since we load individually
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  
  const userName = localStorage.getItem('userName');
  const navigate = useNavigate();
  
  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };
  
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
      if (window.innerWidth <= 768) {
        setSidebarOpen(false);
      } else {
        setSidebarOpen(true);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);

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
    
    fetchDashboardData();

    return () => window.removeEventListener('resize', handleResize);
  }, [navigate]);
  
  const fetchDashboardData = async () => {
    setError('');
    
    // Fetch each statistic independently
    fetchTotalUsers();
    fetchActiveUsers();
    fetchAgents();
    fetchTotalParkingSlots();
    fetchAvailableParkingSlots();
  };

  const fetchTotalUsers = async () => {
    try {
      const response = await userService.countAllUsers();
      setStats(prev => ({
        ...prev,
        totalUsers: response.data.count || 0
      }));
    } catch (err) {
      console.error('Error fetching total users:', err);
      setStats(prev => ({
        ...prev,
        totalUsers: 'N/A'
      }));
    }
  };

  const fetchActiveUsers = async () => {
    try {
      const response = await userService.countActiveUsers();
      setStats(prev => ({
        ...prev,
        activeUsers: response.data.count || 0
      }));
    } catch (err) {
      console.error('Error fetching active users:', err);
      setStats(prev => ({
        ...prev,
        activeUsers: 'N/A'
      }));
    }
  };

  const fetchAgents = async () => {
    try {
      const response = await userService.countAgents();
      setStats(prev => ({
        ...prev,
        agents: response.data.count || 0
      }));
    } catch (err) {
      console.error('Error fetching agents:', err);
      setStats(prev => ({
        ...prev,
        agents: 'N/A'
      }));
    }
  };

  const fetchTotalParkingSlots = async () => {
    try {
      const response = await parkingSlotService.getAllParkingSlots();
      setStats(prev => ({
        ...prev,
        totalParkingSlots: response.data.parkingslotnumber || 0
      }));
    } catch (err) {
      console.error('Error fetching total parking slots:', err);
      setStats(prev => ({
        ...prev,
        totalParkingSlots: 'N/A'
      }));
    }
  };

  const fetchAvailableParkingSlots = async () => {
    try {
      const response = await parkingSlotService.countAvailableParkingSlots();
      setStats(prev => ({
        ...prev,
        availableParkingSlots: response.data.available_parking_slots || 0
      }));
    } catch (err) {
      console.error('Error fetching available parking slots:', err);
      setStats(prev => ({
        ...prev,
        availableParkingSlots: 'N/A'
      }));
    }
  };

  return (
    <div className="admin-dashboard-container">
      <div className={`sidebar ${sidebarOpen ? 'open' : 'closed'} ${isMobile ? 'mobile' : ''}`}>
        <div className="sidebar-header">
          
          <button className="sidebar-toggle" onClick={toggleSidebar}>
            {sidebarOpen ? '◀' : '▶'}
          </button>
        </div>
        
        <nav className="sidebar-nav">
             <button className="sidebar-toggle" onClick={toggleSidebar}>
            {sidebarOpen ? '◀' : '▶'}
          </button>
          <NavLink 
            to="/admin-dashboard"
            className={({ isActive }) => 
              isActive ? "nav-item active" : "nav-item"
            }
          >
            <span className="nav-icon"><i className="fas fa-home"></i></span>
            {sidebarOpen && <span className="nav-text">Dashboard</span>}
          </NavLink>
          
          <NavLink 
            to="/users/list"
            className={({ isActive }) => 
              isActive ? "nav-item active" : "nav-item"
            }
          >
            <span className="nav-icon">👥</span>
            {sidebarOpen && <span className="nav-text">Manage Users</span>}
          </NavLink>
          
          <NavLink 
            to="/parking/list"
            className={({ isActive }) => 
              isActive ? "nav-item active" : "nav-item"
            }
          >
            <span className="nav-icon">🅿️</span>
            {sidebarOpen && <span className="nav-text">Manage Parking<br/> Areas</span>}
          </NavLink>
          
          <NavLink
            to="/users/stats"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            <span className="nav-icon">📈</span>
            {sidebarOpen && <span className="nav-text">View Stats/Revenue</span>}
          </NavLink>
          
          <NavLink
            to="/users/customer-activity"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            <span className="nav-icon"> <i className="fas fa-user"></i></span>
            {sidebarOpen && <span className="nav-text">Customer Activity</span>}
          </NavLink>
          
        </nav>
      </div>
      
      <div className="main-content">
        <header className="dashboard-header">
          {isMobile && (
            <button className="mobile-sidebar-toggle" onClick={toggleSidebar}>
              ☰
            </button>
          )}
          <h1>Admin Dashboard</h1>
          <div className="user-info">
            <div className="welcome-message">
              <span className="welcome-text">Welcome back, <span className="username">{userName || 'Admin'}</span></span>
              
            </div>
          </div>
        </header>
        
        <div className="dashboard-overview">
          <h2>System Overview</h2>
          <p>Here's what's happening in your parking management system</p>
        </div>
        
        <div className="dashboard-statss">
          <div className="stat-cardd">
            <div className="stat-iconn">👥</div>
            <h3>Total Users</h3>
            <p className={`stat-numberr ${stats.totalUsers === 'Loading...' ? 'loadingg' : stats.totalUsers === 'N/A' ? 'na' : ''}`}>
              {stats.totalUsers}
            </p>
          </div>
          
          <div className="stat-cardd">
            <div className="stat-iconn">✅</div>
            <h3>Active Users</h3>
            <p className={`stat-numberr ${stats.activeUsers === 'Loading...' ? 'loadingg' : stats.activeUsers === 'N/A' ? 'na' : ''}`}>
              {stats.activeUsers}
            </p>
          </div>
          
          <div className="stat-cardd">
            <div className="stat-iconn">🛂</div>
            <h3>Agents</h3>
            <p className={`stat-numberr ${stats.agents === 'Loading...' ? 'loadingg' : stats.agents === 'N/A' ? 'na' : ''}`}>
              {stats.agents}
            </p>
          </div>
                 
          <div className="stat-cardd">
            <div className="stat-iconn">🚗</div>
            <h3>Available Area</h3>
            <p className={`stat-numberr ${stats.availableParkingSlots === 'Loading...' ? 'loadingg' : stats.availableParkingSlots === 'N/A' ? 'na' : ''}`}>
              {stats.availableParkingSlots}
            </p>
          </div>

          <div className="stat-cardd">
            <div className="stat-iconn">🅿️</div>
            <h3>Total Parking Area</h3>
            <p className={`stat-numberr ${stats.totalParkingSlots === 'Loading...' ? 'loadingg' : stats.totalParkingSlots === 'N/A' ? 'na' : ''}`}>
              {stats.totalParkingSlots}
            </p>
          </div>
        </div>
        
        {/* Add Revenue Analytics Widget */}
        <TodayRevenue />
        
        <footer className="dashboard-footer">
          <p>© 2025 Smart Parking Management System</p>
          <p className="version">v2.1.0</p>
        </footer>
      </div>
    </div>
  );
}

export default AdminDashboard;
