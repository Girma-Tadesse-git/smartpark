import { useState, useEffect, useCallback } from 'react';
import { parkingSlotService, carService } from '../../services/api';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Modal from '../Modal';
import CheckInSidebar from './CheckInSidebar';
import CheckInRowDynamic from './CheckInRowDynamic';
import './CheckInManagement.css';
import './CheckInOut.css';

const CheckInOut = () => {
  const [parkingAreas, setParkingAreas] = useState([]);
  const [selectedParkingArea, setSelectedParkingArea] = useState(null);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [plateFilter, setPlateFilter] = useState('');
  const [carPlateInputs, setCarPlateInputs] = useState({});
  const [slotNumberFilter, setSlotNumberFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  // Modal state for payment confirmation
  const [paymentModal, setPaymentModal] = useState(null);
  // State to store available slots count for each parking area
  const [availableSlotsCounts, setAvailableSlotsCounts] = useState({});
  
  // Handle sidebar toggle
  const handleSidebarToggle = (isOpen) => {
    setSidebarOpen(isOpen);
  };

  // Show notification message
  const showNotification = (message, type = 'success') => {
    if (type === 'error') {
      toast.error(message);
    } else if (type === 'success') {
      toast.success(message);
    } else if (type === 'warning') {
      toast.warning(message);
    } else {
      toast.info(message);
    }
  };

  // Fetch available slots count for a parking area
  const fetchAvailableSlotCount = async (parkingAreaId) => {
    try {
      const UserEmail = localStorage.getItem('UserEmail');
      if (!UserEmail) return 0;
      
      const response = await parkingSlotService.getAgentSlots(UserEmail, parkingAreaId);
      if (response.data && response.data.slots) {
        const availableSlots = response.data.slots.filter(slot => slot.status === 'free').length;
        return availableSlots;
      }
      return 0;
    } catch (error) {
      console.error('Error fetching slots for parking area:', parkingAreaId, error);
      return 0;
    }
  };

  // Fetch available slots counts for all parking areas
  const fetchAllAvailableSlotsCounts = useCallback(async (areas) => {
    const counts = {};
    const promises = areas.map(async (area) => {
      const count = await fetchAvailableSlotCount(area.id);
      counts[area.id] = count;
      return { areaId: area.id, count };
    });
    
    await Promise.all(promises);
    setAvailableSlotsCounts(counts);
  }, []);

  // Fetch parking areas on component mount
  useEffect(() => {
    const fetchParkingAreas = async () => {
      try {
        setLoading(true);
        const UserEmail = localStorage.getItem('UserEmail');
        if (!UserEmail) {
          setError('User ID not found. Please login again.');
          setLoading(false);
          return;
        }

        const response = await parkingSlotService.getAgentParkingSlots(UserEmail);

        if (response.data && response.data.parking_slots) {
          setParkingAreas(response.data.parking_slots);
          
          // Fetch available slots counts for all parking areas
          await fetchAllAvailableSlotsCounts(response.data.parking_slots);
          
          if (response.data.parking_slots.length > 0) {
            showNotification('Parking areas loaded successfully!');
          } else {
            showNotification('No parking areas found for this agent', 'warning');
          }
        } else {
          setError('Unexpected API response format. Check console for details.');
        }
      } catch (err) {
        setError('Failed to fetch parking areas: ' + (err.response?.data?.message || err.message));
      } finally {
        setLoading(false);
      }
    };

    fetchParkingAreas();
  }, [fetchAllAvailableSlotsCounts]);
  
  // No report data initialization needed - moved to modal component

  // Handle parking area selection
  const handleParkingAreaSelect = async (parkingArea) => {
    try {
      setSelectedParkingArea(parkingArea);
      setLoadingSlots(true);
      setSlots([]);
      setCarPlateInputs({});

      const UserEmail = localStorage.getItem('UserEmail');
      if (!UserEmail) {
        showNotification('User not found. Please login again.', 'error');
        setLoadingSlots(false);
        return;
      }

      const response = await parkingSlotService.getAgentSlots(UserEmail, parkingArea.id);
      if (response.data && response.data.slots) {
        // Process slots to include car plate numbers for occupied slots
        const processedSlots = await Promise.all(response.data.slots.map(async (slot) => {
          if (slot.status === 'occupied') {
            try {
              // Find the active check-in for this slot to get the car plate
              const checkInResponse = await parkingSlotService.getSlotCheckIn(slot.id);
              if (checkInResponse.data && checkInResponse.data.check_in) {
                return { ...slot, car_plate: checkInResponse.data.check_in.car_id };
              }
            } catch (error) {
              console.error(`Error fetching car plate for slot ${slot.id}:`, error);
            }
          }
          return slot;
        }));
        
        setSlots(processedSlots);
        if (processedSlots.length > 0) {
          showNotification('Slots loaded successfully!');
        } else {
          showNotification('No slots found for this parking area', 'warning');
        }
      } else {
        showNotification('Failed to load slots: Unexpected response format', 'error');
      }
    } catch (err) {
      showNotification('Failed to fetch slots: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoadingSlots(false);
    }
  };

  // Handle car plate input change
  const handlePlateInput = useCallback((slotId, value) => {
    setCarPlateInputs(prev => ({ ...prev, [slotId]: value }));
  }, []);

  // Handle individual slot updates from dynamic rows
  const handleSlotUpdate = useCallback((updatedSlot) => {
    setSlots(prevSlots => 
      prevSlots.map(slot => 
        slot.id === updatedSlot.id ? updatedSlot : slot
      )
    );
  }, []);

  // Note: handleCheckIn and handleCheckOut are now handled by CheckInRowDynamic components

  // Handle payment modal opening from dynamic rows
  const handlePaymentModalOpen = useCallback((paymentData) => {
    setPaymentModal(paymentData);
  }, []);

  // Handle payment confirmation
  const handleConfirmPayment = async () => {
    try {
      if (!paymentModal) return;

      // Show processing status on the confirm button
      const confirmButton = document.querySelector('.payment-modal .confirm-button');
      if (confirmButton) {
        confirmButton.textContent = 'Processing...';
        confirmButton.disabled = true;
      }

      // First create a payment record using the new endpoint
      try {
        await carService.createPayment({
          plate_number: paymentModal.plateNumber,
          slot_id: paymentModal.slotId,
          amount: paymentModal.fee
        });
      } catch (error) {
        console.error('Payment record creation failed:', error);
        showNotification('Payment processing failed: ' + (error.response?.data?.message || error.message), 'error');
        
        // Reset button state
        if (confirmButton) {
          confirmButton.textContent = 'Confirm Payment';
          confirmButton.disabled = false;
        }
        return;
      }

      // Then complete the checkout process
      const confirmResponse = await parkingSlotService.checkOutCar({
        slot_id: paymentModal.slotId,
        payment_confirmed: true
      });

      if (confirmResponse.data && confirmResponse.data.message === 'Check-out successful') {
        showNotification('Payment confirmed and car checked out successfully!');
        
        // Call the success callback to update the slot
        if (paymentModal.onPaymentSuccess) {
          paymentModal.onPaymentSuccess();
        }
        
        setPaymentModal(null);
        
        // Report data is now handled in the CheckInReport component
      } else {
        showNotification('Payment confirmation failed: ' + (confirmResponse.data?.message || 'Unknown error'), 'error');
      }
    } catch (err) {
      showNotification('Payment confirmation failed: ' + (err.response?.data?.message || err.message), 'error');
    }
  };

  // Filter parking areas based on search term
  const filteredParkingAreas = parkingAreas.filter((area) => 
    area.city?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    area.sub_city?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    area.woreda?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    area.location_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Filter slots based on multiple filters
  const filteredSlots = slots.filter(slot => {
    // If no filters are applied, return all slots
    if (!plateFilter && !slotNumberFilter && !statusFilter) return true;
    
    // Apply plate number filter
    const matchesPlate = !plateFilter || 
      slot.car_plate?.toLowerCase().includes(plateFilter.toLowerCase());
    
    // Apply slot number filter
    const matchesSlotNumber = !slotNumberFilter || 
      slot.slot_number?.toString().includes(slotNumberFilter);
    
    // Apply status filter
    const matchesStatus = !statusFilter || 
      slot.status?.toLowerCase() === statusFilter.toLowerCase();
    
    // Return true only if all applied filters match
    return matchesPlate && matchesSlotNumber && matchesStatus;
  });

  if (loading) return (
    <div className="page-container">
      <CheckInSidebar isOpen={sidebarOpen} toggleSidebar={handleSidebarToggle} />
      <div className={`main-content ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        <div className="loading-message">Loading parking areas...</div>
      </div>
    </div>
  );
  
  if (error) return (
    <div className="page-container">
      <CheckInSidebar isOpen={sidebarOpen} toggleSidebar={handleSidebarToggle} />
      <div className={`main-content ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        <div className="error-message">{error}</div>
      </div>
    </div>
  );

  return (
    <div className="page-container">
      <CheckInSidebar isOpen={sidebarOpen} toggleSidebar={handleSidebarToggle} />
      
      <div className={`main-content ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        <div className="checkin-out-container">
          <div className="checkin-out-header">
            <h2>Parking Check-In/Out Management</h2>
            
          </div>

          <div className="search-bar-container">
            <input
              type="text"
              placeholder="Search parking areas..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
          

          {parkingAreas.length === 0 ? (
            <div className="no-areas-message">No parking areas found for this agent.</div>
          ) : (
            <div className="checkin-out-management stacked-layout">
          <div className="parking-areas-section">
            <h3>Select a Parking Area:</h3>
            <div className="parking-areas-table-container">
              <table className="parking-areas-table">
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>Location</th>
                    <th>Available Slots</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredParkingAreas.map((parkingArea, index) => (
                    <tr 
                      key={parkingArea.id}
                      className={`parking-area-row ${selectedParkingArea?.id === parkingArea.id ? 'active' : ''}`}
                      onClick={() => handleParkingAreaSelect(parkingArea)}
                    >
                      <td>{index + 1}</td>
                      <td>
                        {`${parkingArea.city || ''}, ${parkingArea.sub_city || ''}, ${parkingArea.woreda || ''} - ${parkingArea.location_name || 'N/A'}`.replace(/^[,\s-]+|[,\s-]+$/g, '').replace(/,\s*,/g, ',').replace(/^\s*-\s*/, '')}
                      </td>
                      <td>{availableSlotsCounts[parkingArea.id] !== undefined ? availableSlotsCounts[parkingArea.id] : 'Loading...'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="slots-section">
            <h3>Indvidual Slots</h3>
            {selectedParkingArea ? (
              <>
                <div className="slot-filters-container">
                  <div className="filter-group">
                    <input
                      type="text"
                      placeholder="Filter by plate number..."
                      value={plateFilter}
                      onChange={(e) => setPlateFilter(e.target.value)}
                      className="filter-input"
                    />
                  </div>
                  <div className="filter-group">
                    <input
                      type="text"
                      placeholder="Filter by slot number..."
                      value={slotNumberFilter}
                      onChange={(e) => setSlotNumberFilter(e.target.value)}
                      className="filter-input"
                    />
                  </div>
                  <div className="filter-group">
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="filter-select"
                    >
                      <option value="">All Statuses</option>
                      <option value="free">Free</option>
                      <option value="occupied">Occupied</option>
                      <option value="reserved">Reserved</option>
                    </select>
                  </div>
                </div>
                {loadingSlots ? (
                  <div className="loading-container">
                    <div className="loading-spinner"></div>
                    <p>Loading slots...</p>
                  </div>
                ) : slots.length === 0 ? (
                  <div className="no-slots-message">
                    No slots found for this parking area.
                  </div>
                ) : (
                  <div className="slots-table-container">
                    <table className="slots-table">
                      <thead>
                        <tr>
                          <th>Slot Number</th>
                          <th>Status</th>
                          <th>Car Input</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredSlots.map((slot) => (
                          <CheckInRowDynamic
                            key={slot.id}
                            initialSlot={slot}
                            carPlateInputs={carPlateInputs}
                            onPlateInputChange={handlePlateInput}
                            onSlotUpdate={handleSlotUpdate}
                            onPaymentModalOpen={handlePaymentModalOpen}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <div className="selection-prompt">
                Please select a parking area to view its slots.
              </div>
            )}
          </div>
        </div>
          )}
        </div>
      </div>

      {paymentModal && (
        <Modal onClose={() => setPaymentModal(null)}>
          <div className="payment-modal">
          <h3>Check-Out Payment Confirmation</h3>
          <div className="payment-details">
            <p><strong>Plate Number:</strong> {paymentModal.plateNumber}</p>
            <p><strong>Slot Number:</strong> {paymentModal.slotNumber}</p>
            <p><strong>Check-in Time:</strong> {new Date(paymentModal.checkInTime).toLocaleString()}</p>
            <p><strong>Check-out Time:</strong> {paymentModal.checkOutTime}</p>
            <p><strong>Duration:</strong> {paymentModal.duration}</p>
            <p><strong>Rate:</strong> ETB {paymentModal.ratePerHour}/hour</p>
            <p className="payment-fee"><strong>Total Fee:</strong> ETB {paymentModal.fee.toFixed(2)}</p>
            </div>
            <div className="payment-actions">
              <button 
                className="confirm-button confirm-payment-button"
                onClick={handleConfirmPayment}
              >
                Confirm Payment
              </button>
              <button 
                className="cancel-payment-button"
                onClick={() => setPaymentModal(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
      
      {/* Report modal has been moved to CheckInSidebar component */}
      
      {/* Toast Container */}
      <ToastContainer
        position="top-right"
        autoClose={4000}
        hideProgressBar={false}
        newestOnTop={true}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="colored"
        toastClassName="custom-toast"
        bodyClassName="custom-toast-body"
        progressClassName="custom-toast-progress"
      />
    </div>
  );
};

export default CheckInOut;
