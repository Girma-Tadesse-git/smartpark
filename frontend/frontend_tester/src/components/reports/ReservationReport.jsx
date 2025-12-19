import React, { useState, useEffect } from 'react';
import { reportsService } from '../../services/reportsService';
import { customerService } from '../../services/customerService';
import authService from '../../services/authService';
import './Reports.css';

const ReservationReport = () => {
  const [reservations, setReservations] = useState([]);
  const [allReservations, setAllReservations] = useState([]);
  const [displayedReservations, setDisplayedReservations] = useState([]);
  const [customerNames, setCustomerNames] = useState({});
  const [customerPhones, setCustomerPhones] = useState({});
  const [slotMap, setSlotMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dateRange, setDateRange] = useState(() => {
    const today = new Date().toISOString().split('T')[0];
    return { start: today, end: today };
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  useEffect(() => {
    fetchReservationReport();
  }, []);

  useEffect(() => {
    filterAndSortReservations();
  }, [allReservations, searchTerm, dateRange, sortConfig, customerNames, customerPhones]);

  const fetchReservationReport = async () => {
    try {
      setLoading(true);
      
      // Check authentication first
      if (!authService.isAuthenticated()) {
        throw new Error('User not authenticated');
      }
      
      const user = authService.getUser();
      console.log('Current user from authService:', user);
      
      // Also check localStorage for backward compatibility
      const userEmail = localStorage.getItem('UserEmail') || localStorage.getItem('userEmail');
      console.log('UserEmail from localStorage:', userEmail);
      
      const email = user?.email || userEmail;
      
      if (!email) {
        console.error('No email found in user object or localStorage');
        throw new Error('User email not found');
      }

      console.log('Using email for reservation report:', email);
      const response = await reportsService.getReservationReport(email);
      
      if (response.success && response.data) {
        const reservationData = response.data.reservations || [];
        setReservations(reservationData);
        setAllReservations(reservationData);
        
        // Fetch customer data for all plate numbers
        const plateNumbers = [...new Set(reservationData.map(r => r.plate_number))];
        await fetchCustomerData(plateNumbers);
        
        // Create slot mapping
        const slotMapping = {};
        reservationData.forEach(reservation => {
          if (reservation.slot_number && reservation.location_name) {
            slotMapping[reservation.slot_id] = `${reservation.location_name} - Slot ${reservation.slot_number}`;
          }
        });
        setSlotMap(slotMapping);
      }
    } catch (err) {
      console.error('Error fetching reservation report:', err);
      setError(err.message || 'Failed to fetch reservation report');
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomerData = async (plateNumbers) => {
    try {
      const names = {};
      const phones = {};
      
      for (const plateNumber of plateNumbers) {
        try {
          const response = await fetch(`http://localhost:8000/api/customer-by-plate/${plateNumber}`);
          if (response.ok) {
            const data = await response.json();
            if (data.customer) {
              names[plateNumber] = data.customer.full_name;
              phones[plateNumber] = data.customer.phone;
            }
          }
        } catch (error) {
          console.warn(`Failed to fetch customer data for ${plateNumber}:`, error);
        }
      }
      
      setCustomerNames(names);
      setCustomerPhones(phones);
    } catch (error) {
      console.error('Error fetching customer data:', error);
    }
  };

  const filterAndSortReservations = () => {
    let filtered = [...allReservations];

    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(reservation => 
        (reservation.plate_number && reservation.plate_number.toLowerCase().includes(term)) ||
        (customerNames[reservation.plate_number] && customerNames[reservation.plate_number].toLowerCase().includes(term)) ||
        (customerPhones[reservation.plate_number] && customerPhones[reservation.plate_number].toLowerCase().includes(term)) ||
        (reservation.status && reservation.status.toLowerCase().includes(term)) ||
        (slotMap[reservation.slot_id] && slotMap[reservation.slot_id].toLowerCase().includes(term))
      );
    }

    // Apply date range filter
    if (dateRange.start || dateRange.end) {
      filtered = filtered.filter(reservation => {
        const reservationDate = new Date(reservation.reserved_at).toISOString().split('T')[0];
        const startMatch = !dateRange.start || reservationDate >= dateRange.start;
        const endMatch = !dateRange.end || reservationDate <= dateRange.end;
        return startMatch && endMatch;
      });
    }

    // Apply sorting
    if (sortConfig.key) {
      filtered.sort((a, b) => {
        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];

        // Handle customer name sorting
        if (sortConfig.key === 'customer_name') {
          aValue = customerNames[a.plate_number] || 'Guest';
          bValue = customerNames[b.plate_number] || 'Guest';
        }

        // Handle location sorting
        if (sortConfig.key === 'location') {
          aValue = slotMap[a.slot_id] || 'N/A';
          bValue = slotMap[b.slot_id] || 'N/A';
        }

        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    setDisplayedReservations(filtered);
    setCurrentPage(1); // Reset to first page when filtering
  };

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
  };

  const handleStartDateChange = (e) => {
    const startDate = e.target.value;
    const today = new Date().toISOString().split('T')[0];
    setDateRange(prev => ({ 
      start: startDate, 
      end: startDate ? today : today 
    }));
  };

  const handleEndDateChange = (e) => {
    setDateRange(prev => ({ ...prev, end: e.target.value }));
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadgeClass = (status) => {
    switch (status?.toLowerCase()) {
      case 'active': 
        return 'reservation-status-active';
      case 'cancelled': 
        return 'reservation-status-cancelled';
      case 'expired': 
        return 'reservation-status-expired';
      case 'checked_in': 
        return 'reservation-status-checked-in';
      case 'completed':
        return 'reservation-status-completed';
      case 'pending':
        return 'reservation-status-pending';
      default: 
        return 'reservation-status-default';
    }
  };

  const getStatusIcon = (status) => {
    switch (status?.toLowerCase()) {
      case 'active': 
        return 'bi bi-check-circle-fill';
      case 'cancelled': 
        return 'bi bi-x-circle-fill';
      case 'expired': 
        return 'bi bi-clock-fill';
      case 'checked_in': 
        return 'bi bi-door-open-fill';
      case 'completed':
        return 'bi bi-check2-all';
      case 'pending':
        return 'bi bi-hourglass-split';
      default: 
        return 'bi bi-question-circle';
    }
  };

  const formatStatusText = (status) => {
    if (!status) return 'N/A';
    return status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  // Calculate pagination
  const totalPages = Math.ceil(displayedReservations.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentReservations = displayedReservations.slice(startIndex, endIndex);

  // Pagination handlers
  const goToPage = (page) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  const goToPrevPage = () => {
    setCurrentPage(prev => Math.max(1, prev - 1));
  };

  const goToNextPage = () => {
    setCurrentPage(prev => Math.min(totalPages, prev + 1));
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="mt-2">Loading reservation report...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger" role="alert">
        <h4 className="alert-heading">Error!</h4>
        <p>{error}</p>
        <button className="btn btn-outline-danger" onClick={fetchReservationReport}>
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="report-section">
      <h3 className="section-title">
        <i className="bi bi-calendar-check me-2"></i>
        Reservation Report
      </h3>
<div className="search-container">
          <input
            type="text"
            className="form-control search-input"
            placeholder="Search by plate number, customer name, phone, status, or location..."
            value={searchTerm}
            onChange={handleSearchChange}
            style={{paddingLeft: '50px'}}
          />
        </div>
      {/* Filters */}
      <div className="filters-container">
        
        <div className="date-range-filters">
          
          <div className="form-group">
            <label htmlFor="startDate">Start Date:</label>
            <input
              type="date"
              id="startDate"
              className="form-control"
              value={dateRange.start}
              onChange={handleStartDateChange}
            />
          </div>
          <div className="form-group">
            <label htmlFor="endDate">End Date:</label>
            <input
              type="date"
              id="endDate"
              className="form-control"
              value={dateRange.end}
              onChange={handleEndDateChange}
            />
          </div>
        </div>
        
        
      </div>

      {/* Summary Cards */}
      <div className="summary-cards-container">
        <div className="summary-card">
          <h3>Total Reservations</h3>
          <p className="reservation-number">{displayedReservations.length}</p>
        </div>
        <div className="summary-card">
          <h3>Active</h3>
          <p className="reservation-number">{displayedReservations.filter(r => r.status === 'active').length}</p>
        </div>
        <div className="summary-card">
          <h3>Cancelled</h3>
          <p className="reservation-number">{displayedReservations.filter(r => r.status === 'cancelled').length}</p>
        </div>
        <div className="summary-card">
          <h3>Expired</h3>
          <p className="reservation-number">{displayedReservations.filter(r => r.status === 'expired').length}</p>
        </div>
        <div className="summary-card">
          <h3>Checked In</h3>
          <p className="reservation-number">{displayedReservations.filter(r => r.status === 'checked_in').length}</p>
        </div>
      </div>

      {/* Reservations Table */}
      <div className="table-responsive">
        {displayedReservations.length === 0 ? (
          <div className="text-center py-5">
            <p>No reservation records found for the selected criteria.</p>
          </div>
        ) : (
          <>
            <table className="table table-striped table-hover">
              <thead>
                <tr>
                  <th onClick={() => handleSort('reserved_at')} style={{ cursor: 'pointer' }}>
                    Date {sortConfig.key === 'reserved_at' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('plate_number')} style={{ cursor: 'pointer' }}>
                    License Plate {sortConfig.key === 'plate_number' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('customer_name')} style={{ cursor: 'pointer' }}>
                    Customer {sortConfig.key === 'customer_name' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th>Phone</th>
                  <th onClick={() => handleSort('location')} style={{ cursor: 'pointer' }}>
                    Location {sortConfig.key === 'location' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('status')} style={{ cursor: 'pointer' }}>
                    Status {sortConfig.key === 'status' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('expires_at')} style={{ cursor: 'pointer' }}>
                    Expires At {sortConfig.key === 'expires_at' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {currentReservations.map((reservation, index) => (
                  <tr key={reservation.id || index}>
                    <td>{formatDateTime(reservation.reserved_at)}</td>
                    <td className="text-uppercase fw-bold">{reservation.plate_number || 'N/A'}</td>
                    <td>{customerNames[reservation.plate_number] || 'Guest'}</td>
                    <td>{customerPhones[reservation.plate_number] || 'N/A'}</td>
                    <td>{slotMap[reservation.slot_id] || 'N/A'}</td>
                    <td>
                      <span className={`badge ${getStatusBadgeClass(reservation.status)} px-3 py-2 rounded-pill`}>
                        <i className={`${getStatusIcon(reservation.status)} me-1`}></i>
                        {formatStatusText(reservation.status)}
                      </span>
                    </td>
                    <td>{formatDateTime(reservation.expires_at)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan="7" className="text-center">
                    <strong>Total: {displayedReservations.length} reservations</strong>
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="pagination-container">
                <div className="pagination-info">
                  Showing {startIndex + 1} to {Math.min(endIndex, displayedReservations.length)} of {displayedReservations.length} entries
                </div>
                <div className="pagination-controls">
                  <button 
                    className="btn btn-sm btn-outline-primary" 
                    onClick={goToPrevPage} 
                    disabled={currentPage === 1}
                  >
                    Previous
                  </button>
                  
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }
                    
                    return (
                      <button
                        key={pageNum}
                        className={`btn btn-sm ${currentPage === pageNum ? 'btn-primary' : 'btn-outline-primary'}`}
                        onClick={() => goToPage(pageNum)}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  
                  <button 
                    className="btn btn-sm btn-outline-primary" 
                    onClick={goToNextPage} 
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ReservationReport;