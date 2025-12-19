  import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { checkInService } from '../../services/checkInService';
import authService from '../../services/authService';
import './CustomerDashboard.css';
import CustomerSidebar from './CustomerSidebar';
import CustomerCheckinHistory from './CustomerCheckinHistory';
import CustomerReservationHistory from './CustomerReservationHistory';

const CustomerDashboard = () => {
  const navigate = useNavigate();
  const [carData, setCarData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userName, setUserName] = useState('');
  const [email, setEmail] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [page, setPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [reservationData, setReservationData] = useState({ reservations: [], status_counts: null });
  const [reservationLoading, setReservationLoading] = useState(false);
  const [reservationError, setReservationError] = useState(null);
  const [reservationPage, setReservationPage] = useState(1);

  // Get user data from secure authService on component mount
  useEffect(() => {
    // Check if user is authenticated and has customer role
    if (!authService.isAuthenticated()) {
      setError('Please log in to view vehicle activity');
      setLoading(false);
      navigate('/login');
      return;
    }

    // Check if user has customer role
    if (!authService.hasRole('customer')) {
      setError('Access denied. Customer access required.');
      setLoading(false);
      navigate('/unauthorized');
      return;
    }

    // Get user data from secure auth service
    const userData = authService.getUser();
    if (userData && userData.email && userData.name) {
      setUserName(userData.name);
      setEmail(userData.email);
      
      console.log('✅ Customer authenticated:', userData.email);
      
      // Fetch activities with the authenticated user's email
      fetchActivities(userData.email, 1);
      
      // Fetch reservation data for counts and history view
      setReservationLoading(true);
      setReservationError(null);
      checkInService.getReservationActivity({ email: userData.email, page: 1, perPage: 5 })
        .then((res) => setReservationData({ reservations: res.reservations || [], status_counts: res.status_counts || null, meta: res.meta || null }))
        .catch((err) => {
          console.error('Reservation fetch error:', err);
          setReservationError(err.response?.data?.error || err.message || 'Failed to fetch reservation activity');
        })
        .finally(() => setReservationLoading(false));
    } else {
      setError('User data not found. Please log in again.');
      setLoading(false);
      navigate('/login');
    }
  }, [navigate]);

  // Ensure reservation history loads when switching to that tab if not loaded yet
  useEffect(() => {
    console.log('Tab changed to:', activeTab);
    if (activeTab === 'reservationHistory' && email) {
      console.log('Fetching reservation data for email:', email);
      setReservationLoading(true);
      setReservationError(null);
      checkInService.getReservationActivity({ email, page: 1, perPage: 5 })
        .then((res) => {
          console.log('Reservation data received:', res);
          setReservationData({ 
            reservations: res.reservations || [], 
            status_counts: res.status_counts || null,
            meta: res.meta || null,
          });
          setReservationPage(1);
        })
        .catch((err) => {
          console.error('Reservation fetch error (tab switch):', err);
          setReservationError(err.response?.data?.error || err.message || 'Failed to fetch reservation activity');
        })
        .finally(() => {
          console.log('Reservation fetch complete');
          setReservationLoading(false);
        });
    }
  }, [activeTab, email]);

  const fetchReservationPage = async (emailValue, pageValue = 1) => {
    try {
      setReservationLoading(true);
      setReservationError(null);
      const res = await checkInService.getReservationActivity({ email: emailValue, page: pageValue, perPage: 5 });
      setReservationData({ reservations: res.reservations || [], status_counts: res.status_counts || null, meta: res.meta || null });
      setReservationPage(pageValue);
    } catch (err) {
      console.error('Reservation pagination error:', err);
      setReservationError(err.response?.data?.error || err.message || 'Failed to load reservations');
    } finally {
      setReservationLoading(false);
    }
  };

  const fetchActivities = async (emailValue, pageValue = 1) => {
    try {
      setLoading(true);
      setError(null);
      
      const data = await checkInService.getCarActivity({ email: emailValue, page: pageValue, perPage: 5 });
      
      if (!data || !data.car) {
        throw new Error('No vehicle history found for your account');
      }
      
      setCarData(data);
      setPage(data.meta?.current_page || pageValue);
    } catch (err) {
      console.error('Error fetching activities:', err);
      setError(err.response?.data?.error || err.message || 'Failed to fetch activity records');
      setCarData(null);
    } finally {
      setLoading(false);
    }
  };

  // Fetch only the history page; keep overview (car and totals) intact
  const fetchHistoryPage = async (emailValue, pageValue) => {
    try {
      setHistoryLoading(true);
      setError(null);
      const data = await checkInService.getCarActivity({ email: emailValue, page: pageValue, perPage: 5 });
      if (!data || !data.meta) {
        throw new Error('Failed to fetch history page');
      }
      // Update only the history portion of the state
      setCarData(prev => ({
        ...(prev || {}),
        check_ins: data.check_ins || [],
        meta: data.meta || null,
      }));
      setPage(data.meta?.current_page || pageValue);
    } catch (err) {
      console.error('Error fetching history page:', err);
      setError(err.response?.data?.error || err.message || 'Failed to fetch history page');
    } finally {
      setHistoryLoading(false);
    }
  };

  const formatDateTime = (dateTimeString) => {
    if (!dateTimeString) return '--';
    const date = new Date(dateTimeString);
    return date.toLocaleString();
  };
  const handleSidebarToggle = (isOpen) => { 
    setSidebarOpen(isOpen);
  };
  return (
    <div className={`customer-dashboard-container ${sidebarOpen ? '' : 'sidebar-collapsed'}`}>
      <CustomerSidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        onToggle={handleSidebarToggle} 
      />
    <div className="dashboard-container">
      <div className="dashboard-header">
        <div className="header-left">
          <h1>
            {activeTab === 'dashboard' && 'Your Parking History'}
            {activeTab === 'history' && 'Check-in History'}
            {activeTab === 'reservationHistory' && 'Reservation History'}
          </h1>
          <p>
            {activeTab === 'dashboard' && 'View your vehicle\'s parking activity and information'}
            {activeTab === 'history' && 'View your check-in and check-out records'}
            {activeTab === 'reservationHistory' && 'View your reservation history and status'}
          </p>
        </div>
        {userName && (
          <div className="welcome-text">
            Welcome, {userName}!
          </div>
        )}
      </div>

      {loading ? (
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading your parking history...</p>
        </div>
      ) : error ? (
        <div className="error-message">
          <p>{error}</p>
          <button onClick={() => window.location.reload()} className="retry-button">
            Retry
          </button>
        </div>
      ) : (
        <div className="activity-container">
          {/* Show overview information only on dashboard tab */}
          {activeTab === 'dashboard' && (
            <>
              {/* Vehicle Information */}
              <div className="vehicle-info">
                <h2>Vehicle Information</h2>
                <div className="info-grid">
                  <div className="info-item">
                    <span className="info-label">Plate Number:</span>
                    <span className="info-value">{carData.car.plate_number}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Customer Name:</span>
                    <span className="info-value">{userName || 'N/A'}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Make:</span>
                    <span className="info-value">{carData.car.make || 'N/A'}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Model:</span>
                    <span className="info-value">{carData.car.model || 'N/A'}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Color:</span>
                    <span className="info-value">{carData.car.color || 'N/A'}</span>
                  </div>
                </div>
              </div>

              {/* Check-in Overview */}
              <div className="checkin-overview">
                <h2>Check-in Overview</h2>
                <div className="info-grid">
                  <div className="info-item">
                    <span className="info-label">Total Check-ins:</span>
                    <span className="info-value">{carData.total_check_ins}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Total Check-outs:</span>
                    <span className="info-value">{carData.total_check_outs}</span>
                  </div>
                </div>
              </div>

              {/* Reservation Overview */}
              {reservationData.status_counts && (
                <div className="reservation-overview">
                  <h2>Reservation Overview</h2>
                  <div className="info-grid">
                      <div className="info-item">
                        <span className="info-label">Reservations Active:</span>
                        <span className="info-value">{reservationData.status_counts.active}</span>
                      </div>
                      <div className="info-item">
                        <span className="info-label">Reservations Cancelled:</span>
                        <span className="info-value">{reservationData.status_counts.cancelled}</span>
                      </div>
                      <div className="info-item">
                        <span className="info-label">Reservations Expired:</span>
                        <span className="info-value">{reservationData.status_counts.expired}</span>
                      </div>
                      <div className="info-item">
                        <span className="info-label">Reservations Checked-in:</span>
                        <span className="info-value">{reservationData.status_counts.checked_in}</span>
                      </div>
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === 'history' && (
            carData.check_ins && carData.check_ins.length > 0 ? (
              <>
                <CustomerCheckinHistory 
                  checkIns={carData.check_ins} 
                  formatDateTime={formatDateTime}
                />
                {carData.meta && (
                  <div className="pagination">
                    <button
                      type="button"
                      disabled={carData.meta.current_page <= 1 || historyLoading}
                      onClick={(e) => { e.preventDefault(); fetchHistoryPage(email, (carData.meta.current_page - 1)); }}
                    >
                      Previous
                    </button>
                    <span>
                      Page {carData.meta.current_page} of {carData.meta.last_page}
                    </span>
                    <button
                      type="button"
                      disabled={carData.meta.current_page >= carData.meta.last_page || historyLoading}
                      onClick={(e) => { e.preventDefault(); fetchHistoryPage(email, (carData.meta.current_page + 1)); }}
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="no-history">
                <p>No parking history found for your vehicle.</p>
              </div>
            )
          )}
          {activeTab === 'reservationHistory' && (
            reservationError ? (
              <div className="error-message">{reservationError}</div>
            ) : reservationData.reservations && reservationData.reservations.length > 0 ? (
              <>
                <CustomerReservationHistory 
                  reservations={reservationData.reservations}
                  formatDateTime={formatDateTime}
                />
                {reservationData.meta && (
                  <div className="pagination">
                    <button
                      type="button"
                      disabled={reservationData.meta.current_page <= 1 || reservationLoading}
                      onClick={(e) => { e.preventDefault(); fetchReservationPage(email, (reservationData.meta.current_page - 1)); }}
                    >
                      Previous
                    </button>
                    <span>
                      Page {reservationData.meta.current_page} of {reservationData.meta.last_page}
                    </span>
                    <button
                      type="button"
                      disabled={reservationData.meta.current_page >= reservationData.meta.last_page || reservationLoading}
                      onClick={(e) => { e.preventDefault(); fetchReservationPage(email, (reservationData.meta.current_page + 1)); }}
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            ) : reservationLoading ? (
              <div className="loading">Loading reservations...</div>
            ) : (
              <div className="no-history">
                <p>No reservation history found.</p>
              </div>
            )
          )}
        </div>
      )}
    </div>
    </div>
  );
};

export default CustomerDashboard;