import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import './OwnerLanding.css';
import OwnerReservationFlow from './OwnerReservationFlow';
import OwnerCancelReservation from './OwnerCancelReservation';
import CustomerRegistration from '../customer/CustomerRegistration';
import CustomerSidebar from '../customer/CustomerSidebar';
import PopularAreas from './PopularAreas';
import SearchResults from './SearchResults';

function OwnerLanding() {
  const navigate = useNavigate();
  // States for location selection
  const [cities, setCities] = useState([]);
  const [subCities, setSubCities] = useState([]);
  const [woredas, setWoredas] = useState([]);
  const [locations, setLocations] = useState([]);
  
  // Customer state
  const [isCustomerLoggedIn, setIsCustomerLoggedIn] = useState(false);
  const [activeTab, setActiveTab] = useState('reservation');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [resultsRef, setResultsRef] = useState(null);
  
  // Selected location states
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedSubCity, setSelectedSubCity] = useState('');
  const [selectedWoreda, setSelectedWoreda] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  
  // Polling timer
  const [pollId, setPollId] = useState(null);

  // Results and loading states
  const [searchResults, setSearchResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showNoResults, setShowNoResults] = useState(false);
  
  // Loading states for buttons
  const [findingNearby, setFindingNearby] = useState(false);
  const [loadingAreaId, setLoadingAreaId] = useState(null);
  
  // Modal states
  const [showReserve, setShowReserve] = useState(false);
  const [reserveSlot, setReserveSlot] = useState(null);
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [showCancel, setShowCancel] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [showCustomerRegistration, setShowCustomerRegistration] = useState(false);
  
  // SearchResults modal states
  const [showParkingModal, setShowParkingModal] = useState(false);
  const [selectedParkingArea, setSelectedParkingArea] = useState(null);

  // All parking slots data
  const [allParkingSlots, setAllParkingSlots] = useState([]);
  // Autocomplete search states
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredParkingAreas, setFilteredParkingAreas] = useState([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchInputRef = useRef(null);
  const [topAreas, setTopAreas] = useState([]);
  const [loadingTopAreas, setLoadingTopAreas] = useState(false);
  const [loadingLocations, setLoadingLocations] = useState(false);
  const [locationError, setLocationError] = useState(null);
  
  // Fetch popular parking locations
  const fetchPopularLocations = async () => {
    try {
      setLoadingLocations(true);
      setLocationError(null);
      const response = await axios.get('http://localhost:8000/api/parking-slots/top-checkins');
      if (response.data && Array.isArray(response.data)) {
        const withCounts = await Promise.all(
          response.data.map(async (area) => {
            try {
              const res = await axios.post('http://localhost:8000/api/slots/parking-slot-id', {
                parking_slot_id: area.parking_area_id,
              });
              const slots = Array.isArray(res.data) ? res.data : (res.data?.slots || []);
              const total = slots.length;
              const free = slots.filter((s) => (s?.status === 'free' || s?.is_available === 1 || s?.is_available === true)).length;
              return { ...area, total_slots: total, free_slots: free };
            } catch (_) {
              return { ...area, total_slots: null, free_slots: null };
            }
          })
        );
        setTopAreas(withCounts);
      }
    } catch (error) {
      setLocationError('Failed to load popular locations. Please try again later.');
      console.error('Error fetching popular locations:', error);
    } finally {
      setLoadingLocations(false);
    }
  };

  // Handle clicking on a popular location card
  const handlePopularLocationClick = async (area) => {
    try {
      setLoadingAreaId(area.parking_area_id);
      
      // Set the search parameters based on the selected area
      setSelectedCity(area.city || '');
      setSelectedSubCity(area.sub_city || '');
      setSelectedWoreda(area.woreda || '');
      setSelectedLocation(area.location_name || '');
      setSearchQuery(area.location_name || '');
      
      // Perform the search for this area
      await performAreaSearch(area.city, area.sub_city, area.woreda, area.location_name);
    } catch (error) {
      console.error('Error selecting popular location:', error);
      setError('Failed to load parking area details. Please try again.');
    } finally {
      setLoadingAreaId(null);
    }
  };

  // Fetch all parking slots on component mount and check if customer is logged in
  useEffect(() => {
    fetchParkingSlots();
    fetchPopularLocations();
    
    // Check if customer is logged in
    const customerName = localStorage.getItem('customerName');
    setIsCustomerLoggedIn(!!customerName);
  }, []);

  // Fetch top checked-in parking areas and compute availability summaries
  const fetchTopCheckedInAreas = async () => {
    try {
      const { data } = await axios.get('http://localhost:8000/api/parking-slots/top-checkins');
      if (Array.isArray(data)) {
        // For each area, fetch its slots to compute availability counts
        const withCounts = await Promise.all(
          data.map(async (area) => {
            try {
              const res = await axios.post('http://localhost:8000/api/slots/parking-slot-id', {
                parking_slot_id: area.parking_area_id,
              });
              const slots = Array.isArray(res.data) ? res.data : (res.data?.slots || []);
              const total = slots.length;
              const free = slots.filter((s) => (s?.status === 'free') || s?.is_available === 1 || s?.is_available === true).length;
              return { ...area, total_slots: total, free_slots: free };
            } catch (_) {
              return { ...area, total_slots: null, free_slots: null };
            }
          })
        );
        setTopAreas(withCounts);
      }
    } catch (e) {
      // fail silently; section simply won't render
    }
  };

  // When searchResults change, scroll into view of the results section
  useEffect(() => {
    if (searchResults && resultsRef) {
      try {
        resultsRef.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (_) {
        // no-op
      }
    }
  }, [searchResults, resultsRef]);
  
  // Handle sidebar toggle
  const handleSidebarToggle = (isOpen) => {
    setSidebarOpen(isOpen);
  };
  
  // Extract unique cities when parking slots data is loaded
  useEffect(() => {
    if (allParkingSlots.length > 0) {
      const uniqueCities = [...new Set(allParkingSlots.map(slot => slot.city))];
      setCities(uniqueCities);
    }
  }, [allParkingSlots]);
  
  // Update sub-cities when city is selected
  useEffect(() => {
    if (selectedCity) {
      const citySlots = allParkingSlots.filter(slot => slot.city === selectedCity);
      const uniqueSubCities = [...new Set(citySlots.map(slot => slot.sub_city))];
      setSubCities(uniqueSubCities);
      setSelectedSubCity('');
      setSelectedWoreda('');
      setSelectedLocation('');
      setWoredas([]);
      setLocations([]);
    }
  }, [selectedCity, allParkingSlots]);
  
  // Update woredas when sub-city is selected
  useEffect(() => {
    if (selectedSubCity) {
      const subCitySlots = allParkingSlots.filter(
        slot => slot.city === selectedCity && slot.sub_city === selectedSubCity
      );
      const uniqueWoredas = [...new Set(subCitySlots.map(slot => slot.woreda))];
      setWoredas(uniqueWoredas);
      setSelectedWoreda('');
      setSelectedLocation('');
      setLocations([]);
    }
  }, [selectedSubCity, selectedCity, allParkingSlots]);
  
  // Update locations when woreda is selected
  useEffect(() => {
    if (selectedWoreda) {
      const woredaSlots = allParkingSlots.filter(
        slot => 
          slot.city === selectedCity && 
          slot.sub_city === selectedSubCity &&
          slot.woreda === selectedWoreda
      );
      const uniqueLocations = [...new Set(woredaSlots.map(slot => slot.location_name))];
      setLocations(uniqueLocations);
      
      setSelectedLocation('');
    }
  }, [selectedWoreda, selectedSubCity, selectedCity, allParkingSlots]);

  // Filter suggestions as user types in the search box
  useEffect(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    if (!q) {
      setFilteredParkingAreas([]);
      setShowNoResults(false);
      return;
    }
    const filtered = allParkingSlots.filter((slot) => {
      const city = (slot.city || '').toLowerCase();
      const sub = (slot.sub_city || '').toLowerCase();
      const woreda = (slot.woreda || '').toLowerCase();
      const loc = (slot.location_name || '').toLowerCase();
      return (
        city.includes(q) || sub.includes(q) || woreda.includes(q) || loc.includes(q)
      );
    });
    setFilteredParkingAreas(filtered);
    setShowNoResults(filtered.length === 0);
  }, [searchQuery, allParkingSlots]);
  
  // Fetch all parking slots from API
  const fetchParkingSlots = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await axios.get('http://localhost:8000/api/parking-slots');
      
      if (response.data && response.data.parking_slots) {
        setAllParkingSlots(response.data.parking_slots);
      } else {
        setError('No parking slots data found');
      }
    } catch (err) {
      console.error('Error fetching parking slots:', err);
      setError('Failed to load parking slots data. Please try again later.');
      
      // For demo purposes, use sample data if API fails
      const sampleData = generateSampleData();
      setAllParkingSlots(sampleData);
    } finally {
      setLoading(false);
      
      // Scroll to results after they're loaded
      setTimeout(() => {
        if (resultsRef) {
          resultsRef.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    }
  };
  
  // Generate sample hierarchical data for demo
  const generateSampleData = () => {
    return [
      { id: 1, city: 'Addis Ababa', sub_city: 'Bole', woreda: 'Woreda 3', location_name: 'Bole Airport', status: 'available', price_per_hour: 50, total_spaces: 30, available_spots: 15 },
      ];
  };
  
  // Shared logic to search and build results for a specific area
  const performAreaSearch = async (city, subCity, woreda, locationName) => {
    setLoading(true);
    setError(null);
    try {
      const parkingAreasResponse = await axios.post(
        'http://localhost:8000/api/parking-slots/area/car-owner',
        { city, sub_city: subCity, woreda, location_name: locationName }
      );
      if (parkingAreasResponse.data && parkingAreasResponse.data.parking_slots) {
        const parkingAreas = parkingAreasResponse.data.parking_slots;
        const availableParkingAreas = [];
        const unavailableParkingAreas = [];
        parkingAreas.forEach((area) => {
          if (area.status === 'available') availableParkingAreas.push(area);
          else unavailableParkingAreas.push(area);
        });

        if (availableParkingAreas.length > 0) {
          const allSlots = [];
          for (const area of availableParkingAreas) {
            try {
              const slotsResponse = await axios.post(
                'http://localhost:8000/api/slots/parking-slot-id',
                { parking_slot_id: area.id }
              );
              if (slotsResponse.data) {
                const { free, occupied, total, slots } = slotsResponse.data;
                allSlots.push({
                  id: area.id,
                  name: area.location_name,
                  address: `${area.woreda}, ${area.sub_city}, ${area.city}`,
                  freeSpots: free,
                  occupiedSpots: occupied,
                  totalSpaces: total,
                  status: area.status,
                  distance: 'Nearby',
                  parkingAreaId: area.id,
                  slotDetails: slots,
                });
              }
            } catch (slotError) {
              console.error('Error fetching slots for parking area:', slotError);
              allSlots.push({
                id: area.id,
                name: area.location_name,
                address: `${area.woreda}, ${area.sub_city}, ${area.city}`,
                freeSpots: 'Unknown',
                occupiedSpots: 'Unknown',
                totalSpaces: 'Unknown',
                status: area.status,
                distance: 'Nearby',
                parkingAreaId: area.id,
              });
            }
          }
          const closedAreas = unavailableParkingAreas.map((area) => ({
            id: area.id,
            name: area.location_name,
            address: `${area.woreda}, ${area.sub_city}, ${area.city}`,
            freeSpots: 0,
            occupiedSpots: 0,
            totalSpaces: 'N/A',
            status: 'closed',
            distance: 'Nearby',
            parkingAreaId: area.id,
          }));
          const searchResultsData = [...allSlots, ...closedAreas];
          setSearchResults(searchResultsData);
          
          // If we have available parking areas, show the first one in the modal
          if (allSlots.length > 0) {
            setSelectedParkingArea({
              ...allSlots[0],
              searchResults: searchResultsData,
              selectedLocation: locationName,
              locationPath: `${city} > ${subCity} > ${woreda} > ${locationName}`
            });
            setShowParkingModal(true);
          }
        } else if (unavailableParkingAreas.length > 0) {
          const closedAreas = unavailableParkingAreas.map((area) => ({
            id: area.id,
            name: area.location_name,
            address: `${area.woreda}, ${area.sub_city}, ${area.city}`,
            freeSpots: 0,
            occupiedSpots: 0,
            totalSpaces: 'N/A',
            status: 'closed',
            distance: 'Nearby',
            parkingAreaId: area.id,
          }));
          setSearchResults(closedAreas);
          setSelectedParkingArea({
            searchResults: closedAreas,
            selectedLocation: locationName,
            locationPath: `${city} > ${subCity} > ${woreda} > ${locationName}`,
            noAvailableSlots: true
          });
          setShowParkingModal(true);
        } else {
          setSearchResults([]);
          setSelectedParkingArea({
            searchResults: [],
            selectedLocation: locationName,
            locationPath: `${city} > ${subCity} > ${woreda} > ${locationName}`,
            noResults: true
          });
          setShowParkingModal(true);
        }
      } else {
        setSearchResults([]);
        setSelectedParkingArea({
          searchResults: [],
          selectedLocation: locationName,
          locationPath: `${city} > ${subCity} > ${woreda} > ${locationName}`,
          noResults: true
        });
        setShowParkingModal(true);
      }
    } catch (error) {
      console.error('Error searching for parking areas:', error);
      setError('Failed to search for parking areas. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle search submit via selectors form
  const handleSearch = async (e) => {
    e.preventDefault();
    if (!selectedLocation) {
      setError('Please select a specific location');
      return;
    }
    await performAreaSearch(selectedCity, selectedSubCity, selectedWoreda, selectedLocation);
  };

  // Handle clicking a suggestion from autocomplete
  const handleParkingAreaSelect = async (area) => {
    setSearchQuery(area.location_name || '');
    setSelectedCity(area.city || '');
    setSelectedSubCity(area.sub_city || '');
    setSelectedWoreda(area.woreda || '');
    setSelectedLocation(area.location_name || '');
    setShowSearchResults(false);
    await performAreaSearch(area.city, area.sub_city, area.woreda, area.location_name);
  };

  // Click on search icon behavior
  const handleSearchIconClick = async () => {
    const q = (searchQuery || '').trim();
    if (!q) {
      // Focus the input when empty
      if (searchInputRef.current) searchInputRef.current.focus();
      setShowSearchResults(true);
      return;
    }
    // If we have matches, search the first one; otherwise show dropdown with no results
    if (filteredParkingAreas.length > 0) {
      await handleParkingAreaSelect(filteredParkingAreas[0]);
    } else {
      setShowNoResults(true);
      setShowSearchResults(true);
    }
  };
  
  // Handle reservation from SearchResults modal
  const handleReserveFromModal = (slot) => {
    setReserveSlot(slot);
    setShowReserve(true);
    setSelectedSlotId(slot.id);
    setShowParkingModal(false);
  };
  
  return (
    <div className={`owner-landing-container ${isCustomerLoggedIn ? 'with-sidebar' : ''} ${isCustomerLoggedIn && !sidebarOpen ? 'sidebar-collapsed' : ''}`}>
      {/* <div className="register-car-button">
        <button onClick={() => setShowCustomerRegistration(true)} className="register-link">
          Register Your Information
        </button>
      </div> */}
      
      {isCustomerLoggedIn && <CustomerSidebar activeTab={activeTab} setActiveTab={setActiveTab} onToggle={handleSidebarToggle} />}
      
      <main className={`owner-main ${isCustomerLoggedIn ? 'with-sidebar' : ''}`}>
        <section className="hero-section">
          <div className="hero-content">
            <h1>Find the Perfect Parking Spot</h1>
            <p>Quickly locate available parking near your destination</p>
            
            <form onSubmit={handleSearch} className="location-form">
              {/* Autocomplete search input */}
              <div className="owner-landing-search-container">
                <div className="owner-landing-search-bar">
                  <input
                    type="text"
                    placeholder="Search for parking areas…"
                    value={searchQuery}
                    ref={searchInputRef}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowSearchResults(true);
                    }}
                    onFocus={() => setShowSearchResults(true)}
                    onBlur={() => setTimeout(() => setShowSearchResults(false), 200)}
                  />
                  <button
                    type="button"
                    className="owner-landing-search-button"
                    aria-label="Search"
                    onClick={handleSearchIconClick}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z" stroke="#64748b" strokeWidth="2"/>
                      <path d="M21 21l-4.3-4.3" stroke="#64748b" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                  </button>
                  {showSearchResults && (searchQuery?.trim()?.length > 0) && (
                    <div className="owner-landing-search-dropdown">
                      {filteredParkingAreas.length > 0 ? (
                        filteredParkingAreas.slice(0, 8).map((area) => (
                          <div
                            key={`${area.id}-${area.location_name}`}
                            className="owner-landing-search-dropdown-item"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleParkingAreaSelect(area)}
                          >
                            <div className="owner-landing-search-item-name">{area.location_name}</div>
                            <div className="owner-landing-search-item-address">{`${area.woreda}, ${area.sub_city}, ${area.city}`}</div>
                          </div>
                        ))
                      ) : (
                        showNoResults ? (
                          <div className="owner-landing-search-dropdown-empty">No matches</div>
                        ) : null
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="location-selectors">
                {/* City Selection */}
                <div className="selector">
                  <label htmlFor="city">City</label>
                  <select 
                    id="city" 
                    value={selectedCity} 
                    onChange={(e) => setSelectedCity(e.target.value)}
                    required
                  >
                    <option value="">Select City</option>
                    {cities.map((city, index) => (
                      <option key={index} value={city}>{city}</option>
                    ))}
                  </select>
                </div>
                
                {/* Sub-City Selection - only enabled if city is selected */}
                <div className="selector">
                  <label htmlFor="subCity">Sub-City</label>
                  <select 
                    id="subCity" 
                    value={selectedSubCity} 
                    onChange={(e) => setSelectedSubCity(e.target.value)}
                    disabled={!selectedCity}
                    required
                  >
                    <option value="">Select Sub-City</option>
                    {subCities.map((subCity, index) => (
                      <option key={index} value={subCity}>{subCity}</option>
                    ))}
                  </select>
                </div>
                
                {/* Woreda Selection - only enabled if sub-city is selected */}
                <div className="selector">
                  <label htmlFor="woreda">Woreda</label>
                  <select 
                    id="woreda" 
                    value={selectedWoreda} 
                    onChange={(e) => setSelectedWoreda(e.target.value)}
                    disabled={!selectedSubCity}
                    required
                  >
                    <option value="">Select Woreda</option>
                    {woredas.map((woreda, index) => (
                      <option key={index} value={woreda}>{woreda}</option>
                    ))}
                  </select>
                </div>
                
                {/* Specific Location Selection - only enabled if woreda is selected */}
                <div className="selector">
                  <label htmlFor="location">Location</label>
                  <select 
                    id="location" 
                    value={selectedLocation} 
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    disabled={!selectedWoreda}
                    required
                  >
                    <option value="">Select Location</option>
                    {locations.map((location, index) => (
                      <option key={index} value={location}>{location}</option>
                    ))}
                  </select>
                </div>
                
                <button type="submit" className="search-button" disabled={loading || !selectedLocation}>
                  {loading ? 'Searching...' : 'Find Parking'}
                </button>
                
              </div>
              
              {error && <div className="error-message">{error}</div>}
              <button type="button" className="btn-secondary" onClick={() => setShowCancel(true)} style={{marginLeft:'10px'}}>
                Cancel Reservation
              </button>
              
              <Link 
                to="/find-parking-near-me" 
                className="find-parking-near-me-btn" 
                style={{marginLeft:'10px', textDecoration: 'none', display: 'inline-block', padding: '10px 15px', backgroundColor: '#4285f4', color: 'white', borderRadius: '4px', fontWeight: '500'}}
                onClick={(e) => {
                  // Get user's location before navigating
                  if (navigator.geolocation) {
                    e.preventDefault();
                    setFindingNearby(true);
                    
                    // Check if permission is already granted
                    navigator.permissions.query({name:'geolocation'}).then(permissionStatus => {
                      if (permissionStatus.state === 'granted') {
                        // Permission already granted, get position and redirect immediately
                        navigator.geolocation.getCurrentPosition(
                          (position) => {
                            const userPos = {
                              lat: position.coords.latitude,
                              lng: position.coords.longitude
                            };
                            sessionStorage.setItem('userLocation', JSON.stringify(userPos));
                            window.location.href = '/find-parking-near-me';
                          },
                          (error) => {
                            console.error('Geolocation error despite permission:', error);
                            toast.error('Error getting your location. Please try again.');
                            setFindingNearby(false);
                          },
                          { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
                        );
                      } else {
                        // Permission not yet granted, request it
                        navigator.geolocation.getCurrentPosition(
                          (position) => {
                            // Store location in sessionStorage for the FindParkingNearMe component to use
                            const userPos = {
                              lat: position.coords.latitude,
                              lng: position.coords.longitude
                            };
                            sessionStorage.setItem('userLocation', JSON.stringify(userPos));
                            // Navigate to the find parking page
                            window.location.href = '/find-parking-near-me';
                          },
                          (error) => {
                            console.error('Geolocation error:', error);
                            // Show toast message instead of navigating
                            toast.error('To access this feature, please enable location services');
                            setFindingNearby(false);
                          },
                          { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
                        );
                      }
                    }).catch(error => {
                      console.error('Permission query error:', error);
                      // Fallback to standard geolocation request
                      navigator.geolocation.getCurrentPosition(
                        (position) => {
                          const userPos = {
                            lat: position.coords.latitude,
                            lng: position.coords.longitude
                          };
                          sessionStorage.setItem('userLocation', JSON.stringify(userPos));
                          window.location.href = '/find-parking-near-me';
                        },
                        (error) => {
                          console.error('Geolocation error:', error);
                          toast.error('To access this feature, please enable location services');
                          setFindingNearby(false);
                        },
                        { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
                      );
                    });
                  } else {
                    toast.error('To access this feature, please use a browser that supports location services');
                    setFindingNearby(false);
                  }
                }}
              >
                {findingNearby ? (
                  <>
                    <span className="spinner"></span>
                    Finding nearby parking...
                  </>
                ) : (
                  '🗺️ Find Parking Near Me'
                )}
              </Link>
            </form>
          </div>
        </section>
        
        {/* Popular Locations Section */}
        <section className="popular-locations">
          <h2>Popular Parking Areas</h2>
          <PopularAreas
            areas={topAreas.slice(0, 5)}
            loading={loadingLocations}
            error={locationError}
            onAreaClick={handlePopularLocationClick}
            onRetry={fetchPopularLocations}
            loadingAreaId={loadingAreaId}
          />
        </section>
        
        <section className="features-section">
          <h2>Why Use Smart Parking?</h2>
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon">🔍</div>
              <h3>Easy Search</h3>
              <p>Find parking spots near your destination with just a few clicks</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">💰</div>
              <h3>Save Money</h3>
              <p>Compare prices and find the most affordable parking options</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">⏱️</div>
              <h3>Save Time</h3>
              <p>No more driving around looking for parking spots</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">📱</div>
              <h3>Easy Booking</h3>
              <p>Reserve your spot in advance and pay online</p>
            </div>
          </div>
        </section>
      </main>
      
      {/* <footer className="owner-footer">
        <div className="footer-content">
          <div className="footer-links">
            <div className="footer-column">
             
              <div className="footer-links-container">
                <Link to="/about">About Us</Link>
                <Link to="/contact">Contact Us</Link>
              </div>
            </div>
          </div>
        </div>
        
      </footer> */}

      {showReserve && reserveSlot && (
        <OwnerReservationFlow slot={reserveSlot} onClose={() => { setShowReserve(false); setReserveSlot(null); handleSearch(); }}/>
      )}
      {showCancel && <OwnerCancelReservation onClose={() => setShowCancel(false)} />}
      {showRegister && <OwnerCancelReservation onClose={() => setShowRegister(false)} />}
      {showCustomerRegistration && (
        <CustomerRegistration 
          isOpen={showCustomerRegistration} 
          onClose={() => setShowCustomerRegistration(false)} 
        />
      )}
      
      {/* SearchResults Modal */}
      {showParkingModal && selectedParkingArea && (
        <SearchResults 
          parkingArea={selectedParkingArea}
          onClose={() => setShowParkingModal(false)}
          onReserve={handleReserveFromModal}
        />
      )}

    </div>
  );
}

export default OwnerLanding;