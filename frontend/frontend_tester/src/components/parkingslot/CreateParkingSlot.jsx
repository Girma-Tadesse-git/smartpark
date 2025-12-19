import { useState, useEffect, useRef } from 'react';
import { parkingSlotService } from '../../services/api';
import Select from 'react-select';
import { toast } from 'react-toastify';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet default markers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const CreateParkingSlot = ({ onSuccess }) => {
  const [formData, setFormData] = useState({
    email: '',
    city: '',
    sub_city: '',
    woreda: '',
    location_name: '',
    latitude: '',
    longitude: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [createdSlot, setCreatedSlot] = useState(null);
  const[Agent_name,setAgentname]=useState(null);
  const [showForm, setShowForm] = useState(true);

  // Agent search states
  const [agents, setAgents] = useState([]);
  const [isLoadingAgents, setIsLoadingAgents] = useState(false);
  const [emailValidationError, setEmailValidationError] = useState(null);
  const debounceTimeout = useRef(null);
  
  // Map states
  const [mapCenter, setMapCenter] = useState([9.0192, 38.7525]); // Default to Addis Ababa
  const [markerPosition, setMarkerPosition] = useState(null);
  const [showMap, setShowMap] = useState(false);
  const [mapSearchQuery, setMapSearchQuery] = useState('');
  const [mapSearchResults, setMapSearchResults] = useState([]);
  const [isSearchingMap, setIsSearchingMap] = useState(false);
  const [searchLocationMarker, setSearchLocationMarker] = useState(null);
  const [userCurrentLocation, setUserCurrentLocation] = useState(null);
  const [mapZoom, setMapZoom] = useState(13); // Add zoom state
  const mapRef = useRef(null); // Add map reference

  // Map click handler component
  const MapClickHandler = () => {
    useMapEvents({
      click: (e) => {
        const { lat, lng } = e.latlng;
        setMarkerPosition([lat, lng]);
        setFormData(prev => ({
          ...prev,
          latitude: lat.toFixed(7),
          longitude: lng.toFixed(7)
        }));
      },
    });
    return null;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Update marker position if coordinates are manually entered
    if (name === 'latitude' || name === 'longitude') {
      const lat = name === 'latitude' ? parseFloat(value) : parseFloat(formData.latitude);
      const lng = name === 'longitude' ? parseFloat(value) : parseFloat(formData.longitude);
      
      if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        setMarkerPosition([lat, lng]);
        setMapCenter([lat, lng]);
      }
    }
  };

  // Clear coordinates
  const clearCoordinates = () => {
    setFormData(prev => ({
      ...prev,
      latitude: '',
      longitude: ''
    }));
    setMarkerPosition(null);
  };

  // Get user's current location
  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          const userLocation = [lat, lng];
          
          setFormData(prev => ({
            ...prev,
            latitude: lat.toFixed(7),
            longitude: lng.toFixed(7)
          }));
          setMarkerPosition(userLocation);
          setMapCenter(userLocation);
          setUserCurrentLocation(userLocation);
          
          // Clear search location marker when using current location
          setSearchLocationMarker(null);
          
          toast.success('Location detected successfully!');
        },
        (error) => {
          toast.error('Failed to get your location. Please set coordinates manually.');
          console.error('Geolocation error:', error);
        }
      );
    } else {
      toast.error('Geolocation is not supported by this browser.');
    }
  };

  // Recenter map to user's current location
  const recenterToUserLocation = () => {
    if (userCurrentLocation) {
      setMapCenter(userCurrentLocation);
      setMapZoom(15); // Zoom in when recentering
      
      // Focus on the map
      setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.setView(userCurrentLocation, 15);
        }
      }, 100);
      
      toast.success('Map recentered to your location!');
    } else {
      // Get fresh location if not stored
      getCurrentLocation();
    }
  };

  // Search for places using Nominatim (OpenStreetMap)
  const searchPlaces = async (query) => {
    if (!query.trim()) {
      setMapSearchResults([]);
      return;
    }

    setIsSearchingMap(true);
    try {
      // Using Nominatim API for geocoding (free and no API key required)
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&countrycodes=et&addressdetails=1`
      );
      const results = await response.json();
      
      const formattedResults = results.map(result => ({
        id: result.place_id,
        name: result.display_name,
        lat: parseFloat(result.lat),
        lng: parseFloat(result.lon),
        type: result.type,
        importance: result.importance
      }));
      
      setMapSearchResults(formattedResults);
    } catch (error) {
      console.error('Error searching places:', error);
      toast.error('Failed to search places. Please try again.');
      setMapSearchResults([]);
    } finally {
      setIsSearchingMap(false);
    }
  };

  // Handle place selection from search results
  const handlePlaceSelect = (place) => {
    const lat = place.lat;
    const lng = place.lng;
    const searchLocation = [lat, lng];
    
    // Set search location marker (different from main marker)
    setSearchLocationMarker(searchLocation);
    setMapCenter(searchLocation);
    setMapZoom(16); // Zoom in to focus on the selected location
    setMapSearchQuery('');
    setMapSearchResults([]);
    
    // Focus on the map after a short delay to ensure state updates
    setTimeout(() => {
      if (mapRef.current) {
        mapRef.current.setView(searchLocation, 16);
      }
    }, 100);
    
    toast.success(`📍 Search location: ${place.name}`);
    toast.info('Click "Use This Location" to set coordinates, or click on map to adjust');
  };

  // Use the searched location as the parking area location
  const useSearchedLocation = () => {
    if (searchLocationMarker) {
      const [lat, lng] = searchLocationMarker;
      setFormData(prev => ({
        ...prev,
        latitude: lat.toFixed(7),
        longitude: lng.toFixed(7)
      }));
      setMarkerPosition(searchLocationMarker);
      
      // Clear search location marker after using it
      setSearchLocationMarker(null);
      
      toast.success('Coordinates set from search location!');
    }
  };

  // Debounced search function
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (mapSearchQuery.trim()) {
        searchPlaces(mapSearchQuery);
      } else {
        setMapSearchResults([]);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [mapSearchQuery]);

  // Format agent data for react-select
  const formatAgentData = (agent) => ({
    value: agent.value || agent.email,
    label: agent.label || `${agent.name} (${agent.user_code}) (${agent.email})`,
    id: agent.id,
    ...agent
  });

  // Search for agents with debounce
  const searchAgents = async (searchTerm) => {
    try {
      setIsLoadingAgents(true);
      const response = await parkingSlotService.searchAgents({ query: searchTerm });
      const formattedAgents = response.data.map(formatAgentData);
      setAgents(formattedAgents);
      return formattedAgents;
    } catch (error) {
      console.error('Error searching agents:', error);
      setAgents([]);
      return [];
    } finally {
      setIsLoadingAgents(false);
    }
  };

  // Handle search input change with debounce
  const handleSearchInputChange = (inputValue, { action }) => {
    if (action === 'input-change') {
      // Clear previous timeout
      if (debounceTimeout.current) {
        clearTimeout(debounceTimeout.current);
      }

      // Set a new timeout
      debounceTimeout.current = setTimeout(() => {
        if (inputValue && inputValue.length >= 2) {
          searchAgents(inputValue);
        } else if (!inputValue) {
          // If input is cleared, reset the agents list
          setAgents([]);
        }
      }, 300);
    }
  };

  // Handle agent selection
  const handleAgentChange = (selectedOption) => {
    if (selectedOption) {
      setFormData(prev => ({
        ...prev,
        email: selectedOption.value
      }));
      setEmailValidationError(null);
    } else {
      setFormData(prev => ({
        ...prev,
        email: ''
      }));
    }
  };

  // Load initial agents when component mounts
  useEffect(() => {
    const loadInitialAgents = async () => {
      try {
        const response = await parkingSlotService.searchAgents({ query: '' });
        const formattedAgents = response.data.map(formatAgentData);
        setAgents(formattedAgents);
      } catch (error) {
        console.error('Error loading initial agents:', error);
      }
    };

    loadInitialAgents();

    // Cleanup function
    return () => {
      if (debounceTimeout.current) {
        clearTimeout(debounceTimeout.current);
      }
    };
  }, []);

  // Validate agent email before submission
  const validateAgentEmail = async (email) => {
    if (!email) {
      setEmailValidationError('Please select an agent');
      return false;
    }

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setEmailValidationError('Please enter a valid email address');
      return false;
    }

    // Check if the selected agent exists in our current agents list
    const agentExists = agents.some(agent => agent.value.toLowerCase() === email.toLowerCase());
    if (!agentExists) {
      setEmailValidationError('Please select a valid agent from the list');
      return false;
    }

    setEmailValidationError(null);
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      // Validate agent email before submission
      const isValidEmail = await validateAgentEmail(formData.email);
      if (!isValidEmail) {
        toast.error('Please select a valid agent before creating the parking area');
        setLoading(false);
        return;
      }

      const response = await parkingSlotService.createParkingSlot(formData);
      setSuccess(response.data.message);
      setCreatedSlot(response.data.parking_slot);
      setAgentname(response.data.Agent_name);
      setShowForm(false);
      
      // Show success toast
      toast.success(response.data.message || 'Parking area created successfully!');
      
      // Call onSuccess callback with the new area data
      if (onSuccess) {
        onSuccess(response.data.parking_slot);
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Failed to create parking slot';
      setError(errorMessage);
      toast.error(errorMessage);
      console.error('Error creating parking slot:', err);
    } finally {
      setLoading(false);
    }
  };
  
  const handleReturnToForm = () => {
    setShowForm(true);
    setCreatedSlot(null);
    setAgentname(null);
    setSuccess(null);
    setFormData({
      email: '',
      city: '',
      sub_city: '',
      woreda: '',
      location_name: '',
      latitude: '',
      longitude: ''
    });
    setMarkerPosition(null);
    setShowMap(false);
  };

  return (
    <div className="create-parking-slot">
      
      
      {error && <div className="error-message">{error}</div>}
      
      {!showForm && createdSlot ? (
        <div className="parking-slot-card">
          <div className="success-message">{success}</div>
          <h3>Parking Area Created Successfully</h3>
          <div className="slot-details">
           
            <div className="detail-item">
              <span className="detail-label">Agent Name:</span>
              <span className="detail-value">{Agent_name}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">City:</span>
              <span className="detail-value">{createdSlot.city}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Sub City:</span>
              <span className="detail-value">{createdSlot.sub_city}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Woreda:</span>
              <span className="detail-value">{createdSlot.woreda}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Location:</span>
              <span className="detail-value">{createdSlot.location_name}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Status:</span>
              <span className="detail-value status-{createdSlot.status}">{createdSlot.status}</span>
            </div>
            {(createdSlot.latitude && createdSlot.longitude) && (
              <div className="detail-item">
                <span className="detail-label">📍 Coordinates:</span>
                <span className="detail-value parking-coordinates-detail">
                  {createdSlot.latitude}, {createdSlot.longitude}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            className="ok-button"
            onClick={handleReturnToForm}
          >
            OK
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Agent Email:</label>
          <Select
            value={agents.find(agent => agent.value === formData.email) || null}
            onChange={handleAgentChange}
            onInputChange={handleSearchInputChange}
            onMenuOpen={() => {
              // Load initial agents when the dropdown is opened if empty
              if (agents.length === 0) {
                searchAgents('');
              }
            }}
            onFocus={() => {
              // Load agents when input is focused and empty
              if (!formData.email) {
                searchAgents('');
              }
            }}
            options={agents}
            isSearchable={true}
            isLoading={isLoadingAgents}
            placeholder="Search for an agent..."
            className={`react-select-container ${emailValidationError ? 'is-invalid' : ''}`}
            classNamePrefix="react-select"
            filterOption={null} // Disable client-side filtering since we're handling it server-side
            noOptionsMessage={({ inputValue }) =>
              inputValue ? 'No agents found' : 'Type to search for agents'
            }
            isDisabled={loading}
            required
            styles={{
              control: (provided, state) => ({
                ...provided,
                minHeight: '38px',
                height: 'auto',
                borderColor: state.isFocused ? '#4c9aff' : '#cfcfcf',
                boxShadow: state.isFocused ? '0 0 0 1px #4c9aff' : 'none',
                '&:hover': {
                  borderColor: state.isFocused ? '#4c9aff' : '#b3b3b3'
                }
              }),
              input: (provided) => ({
                ...provided,
                margin: '0',
                padding: '0',
                color: '#333',
              }),
              valueContainer: (provided) => ({
                ...provided,
                height: '36px',
                padding: '0 8px',
              }),
              indicatorsContainer: (provided) => ({
                ...provided,
                height: '36px',
              })
            }}
          />
          {isLoadingAgents && <div className="text-muted small mt-1">Searching for agents...</div>}
          {emailValidationError && (
            <div className="invalid-feedback d-block" style={{ color: 'red', fontSize: '0.875em', marginTop: '0.25rem' }}>
              {emailValidationError}
            </div>
          )}
          {!emailValidationError && formData.email && !isLoadingAgents && (
            <div className="valid-feedback d-block" style={{ color: 'green', fontSize: '0.875em', marginTop: '0.25rem' }}>Agent selected</div>
          )}
        </div>
        
        <div className="form-group">
          <label>City:</label>
          <input
            type="text"
            name="city"
            value={formData.city}
            onChange={handleChange}
            required
            maxLength={100}
          />
        </div>
        
        <div className="form-group">
          <label>Sub City:</label>
          <input
            type="text"
            name="sub_city"
            value={formData.sub_city}
            onChange={handleChange}
            required
            maxLength={100}
          />
        </div>
        
        <div className="form-group">
          <label>Woreda:</label>
          <input
            type="text"
            name="woreda"
            value={formData.woreda}
            onChange={handleChange}
            required
            maxLength={100}
          />
        </div>
        
        <div className="form-group">
          <label>Location Name:</label>
          <input
            type="text"
            name="location_name"
            value={formData.location_name}
            onChange={handleChange}
            required
            maxLength={100}
          />
        </div>
        
        {/* Location Coordinates Section */}
        <div className="parking-location-section">
          <h3 className="parking-section-title">📍 Location Coordinates (Optional)</h3>
          <p className="parking-section-description">
            Add GPS coordinates to enable "Find Parking Near Me" feature for customers.
          </p>
          
          <div className="parking-coordinates-controls">
            <button
              type="button"
              className="parking-location-btn parking-location-btn-primary"
              onClick={getCurrentLocation}
            >
              📍 Use My Location
            </button>
            <button
              type="button"
              className="parking-location-btn parking-location-btn-secondary"
              onClick={() => setShowMap(!showMap)}
            >
              🗺️ {showMap ? 'Hide Map' : 'Pick on Map'}
            </button>
            {(formData.latitude || formData.longitude) && (
              <button
                type="button"
                className="parking-location-btn parking-location-btn-danger"
                onClick={clearCoordinates}
              >
                🗑️ Clear
              </button>
            )}
            {showMap && userCurrentLocation && (
              <button
                type="button"
                className="parking-location-btn parking-location-btn-info"
                onClick={recenterToUserLocation}
              >
                🎯 Recenter to Me
              </button>
            )}
          </div>
          
          <div className="parking-coordinates-inputs">
            <div className="parking-form-row">
              <div className="parking-form-col">
                <label>Latitude:</label>
                <input
                  type="number"
                  name="latitude"
                  value={formData.latitude}
                  onChange={handleChange}
                  placeholder="e.g., 9.0192"
                  step="any"
                  min="-90"
                  max="90"
                  className="parking-coordinate-input"
                />
              </div>
              <div className="parking-form-col">
                <label>Longitude:</label>
                <input
                  type="number"
                  name="longitude"
                  value={formData.longitude}
                  onChange={handleChange}
                  placeholder="e.g., 38.7525"
                  step="any"
                  min="-180"
                  max="180"
                  className="parking-coordinate-input"
                />
              </div>
            </div>
            
            {(formData.latitude && formData.longitude) && (
              <div className="parking-coordinates-display">
                ✅ Coordinates set: {formData.latitude}, {formData.longitude}
              </div>
            )}
          </div>
          
          {/* Map Picker */}
          {showMap && (
            <div className="parking-map-container">
              <p className="parking-map-instructions">
                📌 Click on the map to set the parking area location or search for a place below
              </p>
              
              {/* Map Search */}
              <div className="parking-map-search">
                <div className="parking-search-input-container">
                  <input
                    type="text"
                    placeholder="Search for a place (e.g., 'Bole Airport', 'Meskel Square')..."
                    value={mapSearchQuery}
                    onChange={(e) => setMapSearchQuery(e.target.value)}
                    className="parking-search-input"
                  />
                  {isSearchingMap && (
                    <div className="parking-search-loading">
                      🔍 Searching...
                    </div>
                  )}
                </div>
                
                {/* Search Results */}
                {mapSearchResults.length > 0 && (
                  <div className="parking-search-results">
                    {mapSearchResults.map((place) => (
                      <div
                        key={place.id}
                        className="parking-search-result-item"
                        onClick={() => handlePlaceSelect(place)}
                      >
                        <div className="parking-search-result-name">
                          📍 {place.name}
                        </div>
                        <div className="parking-search-result-coords">
                          {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                
                {/* Use searched location button */}
                {searchLocationMarker && (
                  <div className="parking-search-action">
                    <button
                      type="button"
                      className="parking-location-btn parking-location-btn-success"
                      onClick={useSearchedLocation}
                    >
                      ✅ Use This Location
                    </button>
                  </div>
                )}
              </div>
              
              <MapContainer
                center={mapCenter}
                zoom={mapZoom}
                ref={mapRef}
                className="parking-map-picker"
                style={{ height: '300px', width: '100%' }}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                />
                <MapClickHandler />
                {/* Main parking area marker (green) */}
                {markerPosition && (
                  <Marker position={markerPosition} />
                )}
                {/* Search location marker (blue) */}
                {searchLocationMarker && (
                  <Marker position={searchLocationMarker} />
                )}
              </MapContainer>
            </div>
          )}
        </div>
        
        <button type="submit" disabled={loading}>
          {loading ? 'Creating...' : 'Create Parking Area'}
        </button>
      </form>
      )}
    </div>
  );
};

export default CreateParkingSlot;
