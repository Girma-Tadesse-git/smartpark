import React, { useState, useEffect } from 'react';
import { reportsService } from '../../services/reportsService';
import { customerService } from '../../services/customerService';
import authService from '../../services/authService';
import './Reports.css';

const PaymentReport = () => {
  const [payments, setPayments] = useState([]);
  const [allPayments, setAllPayments] = useState([]);
  const [filteredPayments, setFilteredPayments] = useState([]);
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
    fetchPaymentReport();
  }, []);

  useEffect(() => {
    filterAndSortPayments();
  }, [allPayments, searchTerm, dateRange, sortConfig, customerNames, customerPhones]);

  const fetchPaymentReport = async () => {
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

      console.log('Using email for payment report:', email);
      const response = await reportsService.getPricingReport(email);
      
      if (response.success && response.data) {
        const paymentData = response.data.payments || [];
        setPayments(paymentData);
        setAllPayments(paymentData);
        
        // Fetch customer data for all plate numbers
        const plateNumbers = [...new Set(paymentData.map(p => p.plate_number))];
        await fetchCustomerData(plateNumbers);
        
        // Create location mapping from payment data
        const locationMapping = {};
        paymentData.forEach(payment => {
          if (payment.parking_slot_id && payment.location_name) {
            locationMapping[payment.parking_slot_id] = `${payment.location_name} (${payment.city}, ${payment.sub_city})`;
          }
        });
        setSlotMap(locationMapping);
      }
    } catch (err) {
      console.error('Error fetching payment report:', err);
      setError(err.message || 'Failed to fetch payment report');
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

  const filterAndSortPayments = () => {
    let filtered = [...allPayments];

    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(payment => 
        (payment.plate_number && payment.plate_number.toLowerCase().includes(term)) ||
        (customerNames[payment.plate_number] && customerNames[payment.plate_number].toLowerCase().includes(term)) ||
        (customerPhones[payment.plate_number] && customerPhones[payment.plate_number].toLowerCase().includes(term)) ||
        (payment.payment_reason && payment.payment_reason.toLowerCase().includes(term)) ||
        (slotMap[payment.parking_slot_id] && slotMap[payment.parking_slot_id].toLowerCase().includes(term))
      );
    }

    // Apply date range filter
    if (dateRange.start || dateRange.end) {
      filtered = filtered.filter(payment => {
        const paymentDate = new Date(payment.paid_at || payment.payment_date).toISOString().split('T')[0];
        const startMatch = !dateRange.start || paymentDate >= dateRange.start;
        const endMatch = !dateRange.end || paymentDate <= dateRange.end;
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
          aValue = slotMap[a.parking_slot_id] || 'N/A';
          bValue = slotMap[b.parking_slot_id] || 'N/A';
        }

        // Handle payment date sorting
        if (sortConfig.key === 'payment_date') {
          aValue = a.paid_at || a.payment_date;
          bValue = b.paid_at || b.payment_date;
        }

        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    setFilteredPayments(filtered);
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

  const getPaymentTypeBadgeClass = (paymentReason) => {
    switch (paymentReason?.toLowerCase()) {
      case 'reservation':
        return 'payment-type-reservation';
      case 'check_in':
        return 'payment-type-checkin';
      
    }
  };

  const formatPaymentType = (paymentReason) => {
    if (!paymentReason) return 'N/A';
    return paymentReason.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const calculateTotal = (field) => {
    return filteredPayments.reduce((sum, payment) => {
      return sum + parseFloat(payment[field] || 0);
    }, 0).toFixed(2);
  };

  // Calculate pagination
  const totalPages = Math.ceil(filteredPayments.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentPayments = filteredPayments.slice(startIndex, endIndex);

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
        <p className="mt-2">Loading payment report...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger" role="alert">
        <h4 className="alert-heading">Error!</h4>
        <p>{error}</p>
        <button className="btn btn-outline-danger" onClick={fetchPaymentReport}>
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="report-section">
      <h3 className="section-title">
        <i className="bi bi-currency-dollar me-2"></i>
        Payment Report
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
          <h3>Total Payments</h3>
          <p className="payment-number">{filteredPayments.length}</p>
        </div>
        <div className="summary-card">
          <h3>Reservation Payments</h3>
          <p className="payment-number">{filteredPayments.filter(p => p.payment_reason === 'reservation').length}</p>
        </div>
        <div className="summary-card">
          <h3>Check-in Payments</h3>
          <p className="payment-number">{filteredPayments.filter(p => p.payment_reason === 'check_in').length}</p>
        </div>
        <div className="summary-card">
          <h3>Total Revenue</h3>
          <p className="payment-number">ETB {calculateTotal('amount')}</p>
        </div>
      </div>

      {/* Payments Table */}
      <div className="table-responsive">
        {filteredPayments.length === 0 ? (
          <div className="text-center py-5">
            <p>No payment records found for the selected criteria.</p>
          </div>
        ) : (
          <>
            <table className="table table-striped table-hover">
              <thead>
                <tr>
                  <th onClick={() => handleSort('payment_date')} style={{ cursor: 'pointer' }}>
                    Date {sortConfig.key === 'payment_date' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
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
                  <th onClick={() => handleSort('payment_reason')} style={{ cursor: 'pointer' }}>
                    Type {sortConfig.key === 'payment_reason' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('amount')} style={{ cursor: 'pointer' }}>
                    Amount {sortConfig.key === 'amount' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {currentPayments.map((payment, index) => (
                  <tr key={payment.id || index}>
                    <td>{formatDateTime(payment.paid_at || payment.payment_date)}</td>
                    <td className="text-uppercase fw-bold">{payment.plate_number || 'N/A'}</td>
                    <td>{customerNames[payment.plate_number] || 'Guest'}</td>
                    <td>{customerPhones[payment.plate_number] || 'N/A'}</td>
                    <td>{slotMap[payment.parking_slot_id] || 'N/A'}</td>
                    <td>
                      <span className={`badge ${getPaymentTypeBadgeClass(payment.payment_reason)} px-3 py-2 rounded-pill`}>
                        <i className="bi bi-credit-card me-1"></i>
                        {formatPaymentType(payment.payment_reason)}
                      </span>
                    </td>
                    <td className="text-right">
                      {parseFloat(payment.amount || 0).toFixed(2)} ETB
                      {payment.tax_amount > 0 && (
                        <div className="text-muted small">
                          (incl. {parseFloat(payment.tax_amount || 0).toFixed(2)} tax)
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan="6" className="text-right">
                    <strong>Total ({filteredPayments.length} payments):</strong>
                  </td>
                  <td className="text-right">
                    <strong>ETB {calculateTotal('amount')}</strong>
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="pagination-container">
                <div className="pagination-info">
                  Showing {startIndex + 1} to {Math.min(endIndex, filteredPayments.length)} of {filteredPayments.length} entries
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

export default PaymentReport;