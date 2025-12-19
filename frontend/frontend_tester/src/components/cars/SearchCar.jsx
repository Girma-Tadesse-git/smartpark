import { useState, useEffect } from 'react';

import { carService } from '../../services/api';
import authService from '../../services/authService';
import { toast } from 'react-toastify';
import RegisterCar from './RegisterCar';
import CarRow from './CarRow';
import Modal from '../Modal';
import './SearchCar.css';

function SearchCar() {
  const [cars, setCars] = useState([]);
  const [filteredCars, setFilteredCars] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');


  // Modal visibility state
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Pagination state - now handled by backend
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCars, setTotalCars] = useState(0);
  const [paginatedCars, setPaginatedCars] = useState([]);
  const [paginationInfo, setPaginationInfo] = useState({});
  const carsPerPage = 8; // Define carsPerPage constant

  useEffect(() => {
    fetchAllCars();
  }, [currentPage]);

  // Reset to page 1 when search term changes
  useEffect(() => {
    if (searchTerm) {
      setCurrentPage(1);
    }
  }, [searchTerm]);

  useEffect(() => {
    // Filter cars locally for search functionality
    if (searchTerm) {
      const filtered = cars.filter(car => {
        const searchLower = searchTerm.toLowerCase();
        return (
          car.plate_number?.toLowerCase().includes(searchLower) ||
          car.make?.toLowerCase().includes(searchLower) ||
          car.model?.toLowerCase().includes(searchLower) ||
          car.color?.toLowerCase().includes(searchLower) ||
          car.unique_number?.toLowerCase().includes(searchLower) ||
          car.customer?.full_name?.toLowerCase().includes(searchLower) ||
          car.customer_name?.toLowerCase().includes(searchLower) ||
          car.customer?.phone?.toLowerCase().includes(searchLower) ||
          car.customer_phone?.toLowerCase().includes(searchLower)
        );
      });
      setFilteredCars(filtered);
      
      // For search results, implement client-side pagination
      const startIndex = (currentPage - 1) * carsPerPage;
      const endIndex = startIndex + carsPerPage;
      setPaginatedCars(filtered.slice(startIndex, endIndex));
    } else {
      setFilteredCars(cars);
      setPaginatedCars(cars); // Show paginated results from backend
    }
  }, [searchTerm, cars, currentPage]);

  const fetchAllCars = async () => {
    setLoading(true);
    setError('');
    
    // Check authentication before making API call
    if (!authService.isAuthenticated()) {
      setError('Please log in to view cars');
      setLoading(false);
      return;
    }
    
    // Check user role
    const userRole = authService.getUserRole();
    if (!authService.hasAnyRole(['admin', 'agent'])) {
      setError(`Access denied. Only admin and agent users can view cars. Your role: ${userRole}`);
      setLoading(false);
      return;
    }
    
    try {
      console.log('🚗 Fetching cars - User role:', userRole, 'Page:', currentPage);
      const response = await carService.getAllCars(currentPage, 8);
      
      if (!response.data) {
        throw new Error('No data received from server');
      }
      
      // Handle paginated response
      if (response.data.data) {
        // New paginated format
        setCars(response.data.data);
        setTotalPages(response.data.last_page);
        setTotalCars(response.data.total);
        setPaginationInfo({
          current_page: response.data.current_page,
          last_page: response.data.last_page,
          per_page: response.data.per_page,
          total: response.data.total,
          from: response.data.from,
          to: response.data.to,
          has_more_pages: response.data.has_more_pages
        });
        console.log('✅ Cars loaded successfully:', response.data.total, 'total cars');
      } else {
        // Fallback for old format
        setCars(response.data);
        setTotalPages(1);
        setTotalCars(response.data.length);
      }
    } catch (err) {
      let errorMessage = 'Error fetching cars';
      
      if (err.response) {
        const status = err.response.status;
        if (status === 401) {
          errorMessage = 'Authentication required. Please log in again.';
          authService.clearAuthData();
        } else if (status === 403) {
          errorMessage = 'Access denied. You do not have permission to view cars.';
        } else if (status === 422) {
          errorMessage = 'Invalid request parameters. Please check your input.';
        } else {
          errorMessage = err.response.data?.message || 
                        `Server error: ${status}`;
        }
      } else if (err.request) {
        errorMessage = 'Network error - no response from server';
      } else {
        errorMessage = err.message || 'Unknown error occurred';
      }
      
      setError(errorMessage);
      setCars([]);
      setFilteredCars([]);
      console.error('❌ Fetch cars error:', err);
      
      // Show toast notification for errors
      toast.error(errorMessage, {
        position: "top-right",
        autoClose: 5000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
    } finally {
      setLoading(false);
    }
  };



  const handleCarUpdate = (updatedCar) => {
    // Update the car in the local state
    const updatedCars = cars.map(car => 
      car.plate_number === updatedCar.plate_number 
        ? updatedCar
        : car
    );
    
    setCars(updatedCars);
  };

  const handleCarAdd = (newCar) => {
    // Add the new car to the beginning of the list
    setCars(prevCars => [newCar, ...prevCars]);
    setCurrentPage(1); // Go to first page to see the new car
  };

  const handleRetry = () => {
    fetchAllCars();
  };

  // Pagination functions - use server-side pagination when not searching
  const displayTotalPages = searchTerm ? Math.ceil(filteredCars.length / carsPerPage) : totalPages;
  const displayTotalCars = searchTerm ? filteredCars.length : totalCars;
  
  const handlePageChange = (pageNumber) => {
    if (pageNumber !== currentPage) {
      setCurrentPage(pageNumber);
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < displayTotalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  // Generate page numbers for pagination
  const getPageNumbers = () => {
    const pageNumbers = [];
    const maxVisiblePages = 5;
    
    if (displayTotalPages <= maxVisiblePages) {
      for (let i = 1; i <= displayTotalPages; i++) {
        pageNumbers.push(i);
      }
    } else {
      const startPage = Math.max(1, currentPage - 2);
      const endPage = Math.min(displayTotalPages, startPage + maxVisiblePages - 1);
      
      for (let i = startPage; i <= endPage; i++) {
        pageNumbers.push(i);
      }
    }
    
    return pageNumbers;
  };

  // Open modal handler
  const openModal = () => setIsModalOpen(true);
  // Close modal handler
  const closeModal = () => setIsModalOpen(false);

  // Callback for successful car registration
  const handleCarRegistered = (newCar) => {
    if (newCar) {
      handleCarAdd(newCar);
    } else {
      fetchAllCars(); // Fallback to refresh all cars
    }
    closeModal();
    toast.success('Car registered successfully!', {
      position: "top-right",
      autoClose: 3000,
      hideProgressBar: false,
      closeOnClick: true,
      pauseOnHover: true,
      draggable: true,
    });
  };

  return (
    <div className="car-list-container">
      <div className="car-list-header">
        <h2>Car Management</h2>
        {/* Replace NavLink with button */}
        <button 
          onClick={openModal} 
          className="register-btn"
          title="Register Car"
          type="button"
        >
          <i className="fas fa-plus-circle"></i>
          Register New Car
        </button>
      </div>
      
      <div className="search-filter">
        <input
          type="text"
          placeholder="Search by car..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>
      
      {error && (
        <div className="error-message">
          {error}
          <button onClick={handleRetry} className="retry-btn">
            Retry
          </button>
        </div>
      )}
      
      {loading ? (
        <div className="loading-message">Loading cars...</div>
      ) : (
        <table className="cars-table">
          <thead>
            <tr>
              <th>Plate Number</th>
              <th>Make</th>
              <th>Model</th>
              <th>Color</th>
              <th>Unique Number</th>
              <th>Customer Name</th>
              <th>Customer Phone</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedCars.length > 0 ? (
              paginatedCars.map(car => (
                <CarRow
                  key={car.plate_number}
                  car={car}
                  onUpdate={handleCarUpdate}
                />
              ))
            ) : (
              <tr>
                <td colSpan="8">
                  {searchTerm ? 'No matching cars found' : 'No cars available'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      {/* Pagination Controls */}
      {(displayTotalPages > 1 || displayTotalCars > carsPerPage) && (
        <div className="pagination-container">
          <div className="pagination-info">
            {searchTerm ? (
              `Showing ${((currentPage - 1) * carsPerPage) + 1} to ${Math.min(currentPage * carsPerPage, filteredCars.length)} of ${filteredCars.length} matching cars`
            ) : (
              `Showing ${paginationInfo.from || ((currentPage - 1) * carsPerPage) + 1} to ${paginationInfo.to || Math.min(currentPage * carsPerPage, displayTotalCars)} of ${displayTotalCars} cars`
            )}
          </div>
          <div className="pagination-controls">
            <button 
              onClick={handlePrevPage} 
              disabled={currentPage === 1}
              className="pagination-btn prev-btn"
            >
              <i className="fas fa-chevron-left"></i> Previous
            </button>
            
            <div className="page-numbers">
              {getPageNumbers().map(pageNumber => (
                <button
                  key={pageNumber}
                  onClick={() => handlePageChange(pageNumber)}
                  className={`page-btn ${currentPage === pageNumber ? 'active' : ''}`}
                >
                  {pageNumber}
                </button>
              ))}
            </div>
            
            <button 
              onClick={handleNextPage} 
              disabled={currentPage === displayTotalPages}
              className="pagination-btn next-btn"
            >
              Next <i className="fas fa-chevron-right"></i>
            </button>
          </div>
        </div>
      )}

      {/* Modal for RegisterCar */}
      {isModalOpen && (
        <Modal onClose={closeModal}>
          <RegisterCar onRegistered={handleCarRegistered} />
          <div style={{ marginTop: '20px', textAlign: 'right' }}>
            <button onClick={closeModal} className="done-btn" type="button">
              close
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default SearchCar;
