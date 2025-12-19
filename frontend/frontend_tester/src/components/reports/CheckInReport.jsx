import React, { useState, useEffect } from 'react';
import { reportsService } from '../../services/reportsService';
import { customerService } from '../../services/customerService';
import authService from '../../services/authService';
import './Reports.css';

const CheckInReport = () => {
  const [checkIns, setCheckIns] = useState([]);
  const [allCheckIns, setAllCheckIns] = useState([]);
  const [displayedCheckIns, setDisplayedCheckIns] = useState([]);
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
  const [itemsPerPage] = useState(4);

  useEffect(() => {
    fetchCheckInReport();
  }, []);

  useEffect(() => {
    filterAndSortCheckIns();
  }, [allCheckIns, searchTerm, dateRange, sortConfig, customerNames, customerPhones]);

  const fetchCheckInReport = async () => {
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

      console.log('Using email for check-in report:', email);
      const response = await reportsService.getCheckInReport(email);
      
      if (response.success && response.data) {
        const checkInData = response.data.check_ins || [];
        setCheckIns(checkInData);
        setAllCheckIns(checkInData);
        
        // Fetch customer data for all plate numbers (car_id in check_ins is plate_number)
        const plateNumbers = [...new Set(checkInData.map(c => c.car_id))];
        await fetchCustomerData(plateNumbers);
        
        // Create slot mapping from check-in data
        const slotMapping = {};
        checkInData.forEach(checkIn => {
          if (checkIn.slot_number && checkIn.location_name) {
            slotMapping[checkIn.slot_id] = `${checkIn.location_name} - Slot ${checkIn.slot_number}`;
          }
        });
        setSlotMap(slotMapping);
      }
    } catch (err) {
      console.error('Error fetching check-in report:', err);
      setError(err.message || 'Failed to fetch check-in report');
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

  const filterAndSortCheckIns = () => {
    let filtered = [...allCheckIns];

    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(checkIn => 
        (checkIn.car_id && checkIn.car_id.toLowerCase().includes(term)) ||
        (customerNames[checkIn.car_id] && customerNames[checkIn.car_id].toLowerCase().includes(term)) ||
        (customerPhones[checkIn.car_id] && customerPhones[checkIn.car_id].toLowerCase().includes(term)) ||
        (slotMap[checkIn.slot_id] && slotMap[checkIn.slot_id].toLowerCase().includes(term))
      );
    }

    // Apply date range filter
    if (dateRange.start || dateRange.end) {
      const isFullDate = (dateStr) => /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
      
      filtered = filtered.filter(checkIn => {
        const checkInDateStr = new Date(checkIn.check_in_time).toISOString().split('T')[0];
        const startInput = dateRange.start;
        const endInput = dateRange.end;
        
        const startIsFull = isFullDate(startInput);
        const endIsFull = isFullDate(endInput);

        let ok = true;
        if (startInput) {
          ok = ok && (startIsFull ? checkInDateStr >= startInput : checkInDateStr.startsWith(startInput));
        }
        if (endInput) {
          ok = ok && (endIsFull ? checkInDateStr <= endInput : checkInDateStr.startsWith(endInput));
        }
        return ok;
      });
    }

    // Apply sorting
    if (sortConfig.key) {
      filtered.sort((a, b) => {
        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];

        // Handle customer name sorting
        if (sortConfig.key === 'customer_name') {
          aValue = customerNames[a.car_id] || 'Guest';
          bValue = customerNames[b.car_id] || 'Guest';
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

    setDisplayedCheckIns(filtered);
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

  const calculateDuration = (checkInTime, checkOutTime) => {
    if (!checkInTime) return 'N/A';
    
    const start = new Date(checkInTime);
    const end = checkOutTime ? new Date(checkOutTime) : new Date();
    const diffMs = end - start;
    
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  };

  // Calculate pagination
  const totalPages = Math.ceil(displayedCheckIns.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentCheckIns = displayedCheckIns.slice(startIndex, endIndex);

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
        <p className="mt-2">Loading check-in report...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger" role="alert">
        <h4 className="alert-heading">Error!</h4>
        <p>{error}</p>
        <button className="btn btn-outline-danger" onClick={fetchCheckInReport}>
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="report-section">
      <h3 className="section-title">
        <i className="bi bi-car-front me-2"></i>
        Check-in Report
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
          <h3>Total Check-ins</h3>
          <p className="checkin-number">{displayedCheckIns.length}</p>
        </div>
        <div className="summary-card">
          <h3>Active Sessions</h3>
          <p className="checkin-number">{displayedCheckIns.filter(checkIn => !checkIn.check_out_time).length}</p>
        </div>
        <div className="summary-card">
          <h3>Completed Sessions</h3>
          <p className="checkin-number">{displayedCheckIns.filter(checkIn => checkIn.check_out_time).length}</p>
        </div>
      </div>

      {/* Check-ins Table */}
      <div className="table-responsive">
        {displayedCheckIns.length === 0 ? (
          <div className="text-center py-5">
            <p>No check-in records found for the selected criteria.</p>
          </div>
        ) : (
          <>
            <table className="table table-striped table-hover">
              <thead>
                <tr>
                  <th onClick={() => handleSort('check_in_time')} style={{ cursor: 'pointer' }}>
                    Check-in Time {sortConfig.key === 'check_in_time' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('car_id')} style={{ cursor: 'pointer' }}>
                    License Plate {sortConfig.key === 'car_id' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('customer_name')} style={{ cursor: 'pointer' }}>
                    Customer {sortConfig.key === 'customer_name' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th>Phone</th>
                  <th onClick={() => handleSort('location')} style={{ cursor: 'pointer' }}>
                    Location {sortConfig.key === 'location' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('check_out_time')} style={{ cursor: 'pointer' }}>
                    Check-out Time {sortConfig.key === 'check_out_time' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th>Duration</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {currentCheckIns.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center py-4">
                      <p>No check-in records found.</p>
                    </td>
                  </tr>
                ) : (
                  currentCheckIns.map((checkIn, index) => (
                    <tr key={checkIn.id || index}>
                      <td>{formatDateTime(checkIn.check_in_time)}</td>
                      <td className="text-uppercase fw-bold">{checkIn.car_id || 'N/A'}</td>
                      <td>{customerNames[checkIn.car_id] || 'Guest'}</td>
                      <td>{customerPhones[checkIn.car_id] || 'N/A'}</td>
                      <td>{slotMap[checkIn.slot_id] || 'N/A'}</td>
                      <td>{formatDateTime(checkIn.check_out_time)}</td>
                      <td>{calculateDuration(checkIn.check_in_time, checkIn.check_out_time)}</td>
                      <td className="status-col">
                        <span className={`status-pill ${checkIn.check_out_time ? 'completed' : 'active'}`}>
                          {checkIn.check_out_time ? 'Completed' : 'Active'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="pagination-container">
                <div className="pagination-info">
                  Showing {startIndex + 1} to {Math.min(endIndex, displayedCheckIns.length)} of {displayedCheckIns.length} entries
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

export default CheckInReport;