import React, { useState, useEffect, useCallback, useMemo } from 'react';

import './viewReservation.css';
import ReservationSidebar from './ReservationSidebar';
import ReservationRow from './ReservationRow';
import reservationService from '../../services/reservationService';
import authService from '../../services/authService';
import Modal from '../Modal';
import MakeReservation from './MakeReservation';
import ReservationPopup from './ReservationPopup';
import ReservationCounter from './ReservationCounter';
import Pagination from '../Pagination';
import { FiSearch } from "react-icons/fi";
import { useRef } from 'react';
import ReservationReport from './ReservationReport';
import Pusher from 'pusher-js';

const ViewReservation = () => {
    const [reservations, setReservations] = useState([]);
    const [filteredReservations, setFilteredReservations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [error, setError] = useState(null);
    const [showMakeReservationModal, setShowMakeReservationModal] = useState(false);
    const [showReservationCounter, setShowReservationCounter] = useState(false);
    const searchInputRef = useRef(null);
    const [showReservationReportModal, setShowReservationReportModal] = useState(false);
    const [wsConnected, setWsConnected] = useState(false);
    
    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [totalItems, setTotalItems] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [statusCounts, setStatusCounts] = useState({});
    const [searchLoading, setSearchLoading] = useState(false);
    
    // Debounce search to avoid too many API calls
    const [searchTimeout, setSearchTimeout] = useState(null);

    // Memoized status class function
    const getStatusClass = useCallback((status) => {
        switch (status) {
            case 'active': return 'status-active';
            case 'expired': return 'status-expired';
            case 'cancelled': return 'status-cancelled';
            case 'checked_in': return 'status-checked-in';
            default: return 'status-default';
        }
    }, []);

    // Handle reservation expiration from WebSocket
    const handleReservationExpired = useCallback((data) => {
        console.log('📢 Reservation expired event received:', data);
        
        const { reservation } = data;
        
        // Update both reservations and filteredReservations states
        const updateReservationStatus = (prevReservations) => {
            return prevReservations.map(res => {
                if (res.id === reservation.id) {
                    // Update the expired reservation with comprehensive data
                    const updatedReservation = {
                        ...res,
                        status: 'expired',
                        expires_at: reservation.expires_at || res.expires_at,
                        reserved_at: reservation.reserved_at || res.reserved_at,
                        // Add timestamp for when the expiration was received
                        expired_received_at: new Date().toLocaleString(),
                    };
                    
                    console.log('🔹 Updated reservation data:', updatedReservation);
                    return updatedReservation;
                }
                return res;
            });
        };
        
        // Update both states to ensure UI reflects the change
        setReservations(updateReservationStatus);
        setFilteredReservations(updateReservationStatus);
        
        // Update status counts to reflect the change
        setStatusCounts(prevCounts => ({
            ...prevCounts,
            active: Math.max(0, (prevCounts.active || 0) - 1),
            expired: (prevCounts.expired || 0) + 1
        }));

        // Show notification with detailed info
        const notificationMessage = `🚗 Reservation Expired!\nPlate: ${reservation.plate_number || 'N/A'}\nSlot: ${reservation.slot_id || 'N/A'}\nExpired at: ${new Date(reservation.expires_at).toLocaleString()}`;
        console.log(notificationMessage);
        
        // Optional: You can add a toast notification here if you have a notification system
        // showNotification('Reservation Expired', notificationMessage, 'warning');
    }, []);

    // Initialize WebSocket connection for Laravel Reverb
    useEffect(() => {
        let pusher = null;
        let channel = null;
        
        const initWebSocket = () => {
            try {
                console.log('🔄 Connecting to Laravel Reverb WebSocket...');
                
                // Get current user ID for agent-specific channel
                const currentUser = authService.getUser();
                if (!currentUser || !currentUser.id) {
                    console.error('❌ No user ID found for WebSocket connection');
                    setWsConnected(false);
                    return;
                }
                
                const agentId = currentUser.id;
                const agentChannel = `agent.${agentId}`;
                console.log(`🎯 Subscribing to agent-specific channel: ${agentChannel}`);
                
                // Create direct Pusher connection like in the working test
                pusher = new Pusher(import.meta.env.VITE_REVERB_APP_KEY, {
                    cluster: 'mt1', // Required by pusher-js but ignored by Reverb
                    wsHost: import.meta.env.VITE_REVERB_HOST,
                    wsPort: import.meta.env.VITE_REVERB_PORT,
                    forceTLS: import.meta.env.VITE_REVERB_SCHEME === 'https',
                    disableStats: true,
                    enabledTransports: ['ws', 'wss'],
                });

                // Connection events
                pusher.connection.bind('connected', () => {
                    console.log('✅ Connected to Reverb WebSocket server');
                    setWsConnected(true);
                });

                pusher.connection.bind('disconnected', () => {
                    console.log('❌ Disconnected from WebSocket server');
                    setWsConnected(false);
                });

                pusher.connection.bind('error', (error) => {
                    console.error('⚠️ WebSocket connection error:', error);
                    setWsConnected(false);
                });

                // Subscribe to agent-specific channel
                channel = pusher.subscribe(agentChannel);

                channel.bind('pusher:subscription_succeeded', () => {
                    console.log(`🎯 Successfully subscribed to ${agentChannel}`);
                    console.log('Channel members count:', channel.members ? channel.members.count : 'N/A');
                    setWsConnected(true);
                });

                channel.bind('pusher:subscription_error', (error) => {
                    console.error(`❌ Failed to subscribe to ${agentChannel}:`, error);
                    setWsConnected(false);
                });

                // Listen to reservation expired events
                channel.bind('reservation.expired', handleReservationExpired);

                console.log(`🔌 WebSocket initialization completed for agent ${agentId}`);
                
            } catch (error) {
                console.error('❌ Failed to connect to WebSocket:', error);
                setWsConnected(false);
            }
        };

        initWebSocket();

        // Monitor connection status
        const checkConnection = () => {
            if (pusher && pusher.connection) {
                const state = pusher.connection.state;
                setWsConnected(state === 'connected');
            }
        };

        const connectionInterval = setInterval(checkConnection, 5000);

        // Cleanup on unmount
        return () => {
            clearInterval(connectionInterval);
            if (channel) {
                channel.unbind_all();
                channel.unsubscribe();
            }
            if (pusher) {
                pusher.disconnect();
                console.log('🔌 WebSocket disconnected and channel unsubscribed');
            }
        };
    }, [handleReservationExpired]);

    // Fetch reservations from backend with pagination and search
    const fetchReservations = useCallback(async (page = 1, perPage = 10, search = '', status = 'all') => {
        try {
            setLoading(page === 1); // Only show main loading for first page
            setSearchLoading(page !== 1); // Show search loading for subsequent pages
            setError(null);
            
            const userEmail = localStorage.getItem('UserEmail');
            if (!userEmail) {
                throw new Error('User not found. Please log in again.');
            }

            const options = {
                page: page,
                per_page: perPage
            };
            
            if (search.trim()) {
                options.search = search.trim();
            }
            
            if (status !== 'all') {
                options.status = status;
            }

            const response = await reservationService.getAllReservationsByAgent(userEmail, options);
            
            // Transform the data to match our component structure
            const transformedReservations = response.reservations.map(reservation => ({
                id: reservation.id,
                location: `${reservation.city}, ${reservation.sub_city}, ${reservation.woreda} - ${reservation.location_name}`,
                customer_name: reservation.customer_name || 'N/A',
                phone_no: reservation.customer_phone || 'N/A',
                plate_no: reservation.plate_number,
                slot_no: reservation.slot_number,
                status: reservation.status,
                reserved_at: reservation.reserved_at,
                expires_at: reservation.expires_at
            }));

            setReservations(transformedReservations);
            setFilteredReservations(transformedReservations);
            
            // Update pagination info
            if (response.pagination) {
                setCurrentPage(response.pagination.current_page);
                setTotalItems(response.pagination.total);
                setTotalPages(response.pagination.last_page);
            }
            
            // Update status counts
            if (response.status_counts) {
                setStatusCounts(response.status_counts);
            }
            
        } catch (error) {
            console.error('Error fetching reservations:', error);
            setError(error.message || 'Failed to fetch reservations');
        } finally {
            setLoading(false);
            setSearchLoading(false);
        }
    }, []);

    // Remove the old filtered reservations memo since we now handle filtering on the server
    // Update filtered reservations when memo changes
    useEffect(() => {
        // No need to filter locally anymore since filtering is done server-side
    }, []);

    // Fetch reservations on component mount
    useEffect(() => {
        fetchReservations(currentPage, itemsPerPage, searchTerm, statusFilter);
    }, [fetchReservations, currentPage, itemsPerPage, statusFilter]);
    
    // Handle search with debounce
    useEffect(() => {
        if (searchTimeout) {
            clearTimeout(searchTimeout);
        }
        
        const timeout = setTimeout(() => {
            setCurrentPage(1); // Reset to first page when searching
            fetchReservations(1, itemsPerPage, searchTerm, statusFilter);
        }, 300); // 300ms debounce
        
        setSearchTimeout(timeout);
        
        return () => {
            if (searchTimeout) {
                clearTimeout(searchTimeout);
            }
        };
    }, [searchTerm]);

    const handleStatusFilterChange = useCallback((e) => {
        const newStatus = e.target.value;
        setStatusFilter(newStatus);
        setCurrentPage(1); // Reset to first page when changing filter
    }, []);

    const handleSearchChange = useCallback((e) => {
        setSearchTerm(e.target.value);
    }, []);
    
    // Pagination handlers
    const handlePageChange = useCallback((page) => {
        setCurrentPage(page);
        fetchReservations(page, itemsPerPage, searchTerm, statusFilter);
    }, [fetchReservations, itemsPerPage, searchTerm, statusFilter]);
    
    const handlePageSizeChange = useCallback((newSize) => {
        setItemsPerPage(newSize);
        setCurrentPage(1); // Reset to first page when changing page size
        fetchReservations(1, newSize, searchTerm, statusFilter);
    }, [fetchReservations, searchTerm, statusFilter]);

    const handleOpenMakeReservation = useCallback(() => {
        setShowMakeReservationModal(true);
    }, []);
    
    const handleCloseMakeReservation = useCallback(() => {
        setShowMakeReservationModal(false);
    }, []);

    const handleOpenReservationCounter = useCallback(() => {
        setShowReservationCounter(true);
    }, []);

    const handleCloseReservationCounter = useCallback(() => {
        setShowReservationCounter(false);
    }, []);

    const handleOpenReservationReport = useCallback(() => {
        setShowReservationReportModal(true);
    }, []);

    const handleCloseReservationReport = useCallback(() => {
        setShowReservationReportModal(false);
    }, []);

    const handleReservationMade = useCallback(async () => {
        // Refresh the current page after a new reservation is made
        await fetchReservations(currentPage, itemsPerPage, searchTerm, statusFilter);
    }, [fetchReservations, currentPage, itemsPerPage, searchTerm, statusFilter]);

        // OPTIMIZED: Handle reservation actions with proper state updates
        const handleAction = useCallback(async (reservationId, action) => {
            try {
                const userEmail = localStorage.getItem('UserEmail');
                if (!userEmail) {
                    alert('User not found. Please log in again.');
                    return;
                }

                // Find the reservation to get the plate number
                const reservation = reservations.find(r => r.id === reservationId);
                if (!reservation) {
                    alert('Reservation not found.');
                    return;
                }

                if (action === 'checkin') {
                    // Only allow check-in for active reservations
                    if (reservation.status !== 'active') {
                        alert('Only active reservations can be checked in.');
                        return;
                    }
                    
                    await reservationService.checkInByReservation(userEmail, reservation.plate_no);
                    alert('Car checked in successfully!');
                    
                    // Update both states and status counts
                    const updateReservationStatus = (prevReservations) => {
                        return prevReservations.map(res => 
                            res.id === reservationId 
                                ? { ...res, status: 'checked_in' }
                                : res
                        );
                    };
                    
                    setReservations(updateReservationStatus);
                    setFilteredReservations(updateReservationStatus);
                    
                    // Update status counts
                    setStatusCounts(prevCounts => ({
                        ...prevCounts,
                        active: Math.max(0, (prevCounts.active || 0) - 1),
                        checked_in: (prevCounts.checked_in || 0) + 1
                    }));
                    
                } else if (action === 'cancel') {
                    // Only allow cancellation for active reservations
                    if (reservation.status !== 'active') {
                        alert('Only active reservations can be cancelled.');
                        return;
                    }
                    
                    await reservationService.cancelReservationByAgent(reservation.plate_no);
                    alert('Reservation cancelled successfully!');
                    
                    // Update both states and status counts
                    const updateReservationStatus = (prevReservations) => {
                        return prevReservations.map(res => 
                            res.id === reservationId 
                                ? { ...res, status: 'cancelled' }
                                : res
                        );
                    };
                    
                    setReservations(updateReservationStatus);
                    setFilteredReservations(updateReservationStatus);
                    
                    // Update status counts
                    setStatusCounts(prevCounts => ({
                        ...prevCounts,
                        active: Math.max(0, (prevCounts.active || 0) - 1),
                        cancelled: (prevCounts.cancelled || 0) + 1
                    }));
                }
                
            } catch (error) {
                console.error(`Error performing ${action}:`, error);
                alert(error.response?.data?.message || `Failed to ${action} reservation. Please try again.`);
            }
        }, [reservations]);

    return (
        <div className="view-reservation-container">
            <ReservationSidebar />
            <div className="reservation-content">
                <h2 className="reservation-title">View Reservations</h2>
            
                {/* WebSocket Status Indicator */}
                <div style={{ backgroundColor: '#f5f5f5', padding: '10px', borderRadius: '8px', marginBottom: '15px' }}>
                    <div style={{ display: 'flex', gap: '20px', alignItems: 'center', fontSize: '14px' }}>
                        
                        {/* <div>
                            <strong>Server:</strong> ws://{import.meta.env.VITE_REVERB_HOST || 'localhost'}:{import.meta.env.VITE_REVERB_PORT || 6001}
                        </div>
                        <div>
                            <strong>Channel:</strong> reservations
                        </div>
                        <div>
                            <strong>Event:</strong> reservation.expired
                        </div> */}
                    </div>
                </div>

                <div className="reservation-header">
                    <div className="search-container">
                        <input
                            ref={searchInputRef}
                            type="text"
                            placeholder="Search:plate number, customer, location, status, car details..."
                            value={searchTerm}
                            onChange={handleSearchChange}
                            className="search-input"
                            style={{paddingLeft:'60px'}}
                        />
                        {searchLoading && (
                            <div className="search-loading-indicator">
                                <div className="search-spinner"></div>
                            </div>
                        )}
                    </div>
                    <div className="action-buttons">
                        <button
                            className="make-reservation-btn"
                            onClick={handleOpenMakeReservation}
                        >
                            <span>+</span> Make Reservation
                        </button><br/>
                        {/* <button
                            className="make-reservation-btn"
                            onClick={handleOpenReservationReport}
                        >
                            view reservation report
                        </button> */}
                        <button
                            className="customer-activity-btn"
                            onClick={handleOpenReservationCounter}
                        >
                            📊 Customer Activity
                        </button>
                        
                    </div>
                    
                </div>
                
                {loading ? (
                    <div className="loading-container">
                        <div className="loading-spinner"></div>
                        <p>Loading reservations...</p>
                    </div>
                ) : error ? (
                    <div className="error-container">
                        <div className="error-message">
                            <h3>Error Loading Reservations</h3>
                            <p>{error}</p>
                            <button
                                className="retry-btn"
                                onClick={fetchReservations}
                            >
                                Retry
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="reservation-table-container">
                        <div>
                            <strong>Status:</strong>
                            <span style={{ marginLeft: '5px' }}>
                                {wsConnected ? '🟢' : '🔴'}
                            </span>
                        </div>
                        <table className="reservation-table">
                            <thead>
                                <tr>
                                    <th>Location</th>
                                    <th>Customer Name</th>
                                    <th>Phone No.</th>
                                    <th>Plate No.</th>
                                    <th>Slot No.</th>
                                    <th>
                                        <select
                                            id="status-filter"
                                            className="status-filter-dropdown"
                                            value={statusFilter}
                                            onChange={handleStatusFilterChange}
                                        >
                                            <option value="all">All Status {statusCounts && `(${Object.values(statusCounts).reduce((a, b) => a + b, 0)})`}</option>
                                            <option value="active">Active {statusCounts?.active ? `(${statusCounts.active})` : ''}</option>
                                            <option value="cancelled">Cancelled {statusCounts?.cancelled ? `(${statusCounts.cancelled})` : ''}</option>
                                            <option value="expired">Expired {statusCounts?.expired ? `(${statusCounts.expired})` : ''}</option>
                                            <option value="checked_in">Checked In {statusCounts?.checked_in ? `(${statusCounts.checked_in})` : ''}</option>
                                        </select>
                                    </th>
                                    <th>Reserved At</th>
                                    <th>Expires At</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredReservations.length > 0 ? (
                                    filteredReservations.map((reservation) => (
                                        <ReservationRow
                                            key={`reservation-${reservation.id}`}
                                            reservation={reservation}
                                            onAction={handleAction}
                                            getStatusClass={getStatusClass}
                                        />
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="9" className="no-data-message">
                                            {loading ? 'Loading reservations...' : 
                                             searchTerm ? `No reservations found matching "${searchTerm}"` :
                                             statusFilter !== 'all' ? `No ${statusFilter} reservations found` :
                                             'No reservations found.'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                        
                        {/* Pagination Component */}
                        {totalItems > 0 && (
                            <Pagination
                                currentPage={currentPage}
                                totalPages={totalPages}
                                totalItems={totalItems}
                                itemsPerPage={itemsPerPage}
                                onPageChange={handlePageChange}
                                onPageSizeChange={handlePageSizeChange}
                                pageSizeOptions={[5, 10, 20, 50]}
                                showInfo={true}
                                showSizeSelector={true}
                            />
                        )}
                    </div>
                )}
            </div>

            {/* Make Reservation Modal */}
            <Modal show={showMakeReservationModal} onClose={handleCloseMakeReservation}>
                <MakeReservation
                    onClose={handleCloseMakeReservation}
                    onReservationMade={handleReservationMade}
                />
            </Modal>

            {/* Reservation Report Modal */}
            <Modal show={showReservationReportModal} onClose={handleCloseReservationReport}>
                <ReservationReport
                    onClose={handleCloseReservationReport}
                />
            </Modal>

            {/* Customer Activity Popup */}
            <ReservationPopup
                show={showReservationCounter}
                onClose={handleCloseReservationCounter}
                title="Customer Activity Counter"
            >
                <ReservationCounter onClose={handleCloseReservationCounter} />
            </ReservationPopup>
        </div>
    );
};

export default ViewReservation;