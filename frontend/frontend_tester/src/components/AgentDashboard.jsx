import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { parkingSlotService, revenueService } from '../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts';
import TodayRevenue from './TodayRevenue';
import './AgentDashboard.css';
import AgentSidebar from './Agentsidebar';

function AgentDashboard() {
  const [stats, setStats] = useState({
    availableSpots: 0,
    unavailableSpots: 0,
    carsParkedToday: 0,
    revenueToday: 0
  });
  const [revenueData, setRevenueData] = useState({
    today_grand_total: 0,
    today_checkin_revenue: 0,
    today_reservation_revenue: 0,
    trend_analysis: {
      daily_data: [],
      total_trend: '0%',
      checkin_trend: '0%',
      reservation_trend: '0%'
    }
  });
  const [loading, setLoading] = useState(true);
  const [revenueLoading, setRevenueLoading] = useState(true);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  
  const userName = localStorage.getItem('userName');
  const UserEmail = localStorage.getItem('UserEmail');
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
    
    // Redirect if not agent
    if (userRole !== 'agent') {
      navigate('/admin-dashboard');
      return;
    }
    
    fetchDashboardData();
    fetchRevenueData();

    return () => window.removeEventListener('resize', handleResize);
  }, [navigate, UserEmail]);
  
  const fetchDashboardData = async () => {
    if (!UserEmail) return;
    
    setLoading(true);
    setError('');
    
    try {
      // Get system-wide available and unavailable slots count
      const slotsCountResponse = await parkingSlotService.getAvailableAndUnavailableSlots(UserEmail);
      
      // Get today's check-ins
      const todayCheckInsResponse = await parkingSlotService.getTodayCheckIns(UserEmail);
      
      setStats({
        availableSpots: slotsCountResponse.data.available || 0,
        unavailableSpots: slotsCountResponse.data.unavailable || 0,
        carsParkedToday: todayCheckInsResponse.data.check_ins || 0,
        revenueToday: 0 // Will be updated by revenue data
      });
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError('Failed to load dashboard statistics. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const fetchRevenueData = async () => {
    if (!UserEmail) return;
    
    setRevenueLoading(true);
    
    try {
      const response = await revenueService.getAgentRevenueAnalytics(UserEmail);
      setRevenueData(response.data);
      
      // Update stats with today's revenue
      setStats(prevStats => ({
        ...prevStats,
        revenueToday: response.data.today_grand_total
      }));
    } catch (err) {
      console.error('Error fetching revenue data:', err);
      // Don't set error here as it's not critical for basic dashboard functionality
    } finally {
      setRevenueLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'ETB',
      minimumFractionDigits: 2
    }).format(amount);
  };

  const getTrendColor = (trend) => {
    if (trend.startsWith('+')) return '#4cc9f0';
    if (trend.startsWith('-')) return '#ef233c';
    return '#6c757d';
  };

  const getTrendIcon = (trend) => {
    if (trend.startsWith('+')) return '↗';
    if (trend.startsWith('-')) return '↘';
    return '→';
  };

  return (
    <div className="agent-dashboard-container">
      <AgentSidebar isOpen={sidebarOpen} toggleSidebar={toggleSidebar} />
      
      <div className="main-content">
        <header className="dashboard-header">
          {isMobile && (
            <button className="mobile-sidebar-toggle" onClick={toggleSidebar}>
              ☰
            </button>
          )}
          <h1>Agent Dashboard</h1>
          <div className="user-info">
            <span>Welcome, {userName || 'Agent'}</span>
          </div>
        </header>
        
        {error && <div className="dashboard-error">{error}</div>}
        
        {loading ? (
          <div className="loading-indicator">Loading dashboard data...</div>
        ) : (
          <div className="dashboard-stats">
            <div className="stat-card">
              <h3>Available spots</h3>
              <div className="stat-value">{stats.availableSpots}</div>
            </div>
            
            <div className="stat-card">
              <h3>Occupied Spots</h3>
              <div className="stat-value">{stats.unavailableSpots}</div>
            </div>
            
            <div className="stat-card">
              <h3>Cars Parked Today</h3>
              <div className="stat-value">{stats.carsParkedToday}</div>
            </div>
          </div>
        )}

        {/* Revenue Analytics Section */}
        <div className="revenue-analytics-section">
          <h2 className="section-title">Revenue Analytics</h2>
          
          {revenueLoading ? (
            <div className="loading-indicator">Loading revenue data...</div>
          ) : (
            <>
              {/* Revenue Stats Cards - Only Today's Data */}
              <div className="revenue-stats">
                <div className="revenue-card today-grand-total">
                  <div className="revenue-header">
                    <h3>Today's Grand Total</h3>
                    <span className="trend-indicator" style={{ color: getTrendColor(revenueData.trend_analysis.total_trend) }}>
                      {getTrendIcon(revenueData.trend_analysis.total_trend)} {revenueData.trend_analysis.total_trend}
                    </span>
                  </div>
                  <div className="revenue-value">{formatCurrency(revenueData.today_grand_total)}</div>
                </div>

                <div className="revenue-card today-checkin">
                  <div className="revenue-header">
                    <h3>Today's Check-in Revenue</h3>
                    <span className="trend-indicator" style={{ color: getTrendColor(revenueData.trend_analysis.checkin_trend) }}>
                      {getTrendIcon(revenueData.trend_analysis.checkin_trend)} {revenueData.trend_analysis.checkin_trend}
                    </span>
                  </div>
                  <div className="revenue-value">{formatCurrency(revenueData.today_checkin_revenue)}</div>
                </div>

                <div className="revenue-card today-reservation">
                  <div className="revenue-header">
                    <h3>Today's Reservation Revenue</h3>
                    <span className="trend-indicator" style={{ color: getTrendColor(revenueData.trend_analysis.reservation_trend) }}>
                      {getTrendIcon(revenueData.trend_analysis.reservation_trend)} {revenueData.trend_analysis.reservation_trend}
                    </span>
                  </div>
                  <div className="revenue-value">{formatCurrency(revenueData.today_reservation_revenue)}</div>
                </div>
              </div>

              {/* 7-Day Trend Chart */}
              <div className="charts-section">
                <div className="chart-container">
                  <h3 className="chart-title">7-Day Revenue Trend</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={revenueData.trend_analysis.daily_data}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="day_name"
                        tick={{ fontSize: 12 }}
                      />
                      <YAxis
                        tick={{ fontSize: 12 }}
                        tickFormatter={(value) => `ETB${value}`}
                      />
                      <Tooltip
                        formatter={(value, name) => [formatCurrency(value), name]}
                        labelFormatter={(label, payload) => {
                          if (payload && payload[0]) {
                            return `${payload[0].payload.day_name} (${payload[0].payload.date})`;
                          }
                          return label;
                        }}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="total"
                        stroke="#4361ee"
                        strokeWidth={3}
                        name="Grand Total"
                        dot={{ fill: '#4361ee', strokeWidth: 2, r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="checkin"
                        stroke="#4cc9f0"
                        strokeWidth={2}
                        name="Check-in Revenue"
                        dot={{ fill: '#4cc9f0', strokeWidth: 2, r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="reservation"
                        stroke="#f72585"
                        strokeWidth={2}
                        name="Reservation Revenue"
                        dot={{ fill: '#f72585', strokeWidth: 2, r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
        </div>
        
        
        
        <footer className="dashboard-footer">
          <p>© 2025 User Management System</p>
        </footer>
      </div>
    </div>
  );
}

export default AgentDashboard;