import { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import { toast } from 'react-toastify';
import 'leaflet-routing-machine';
import './OwnerFindParkingNearMe.css';
import OwnerReservationFlow from './OwnerReservationFlow';
import SlotSelectionModal from './SlotSelectionModal';
import { FiMap, FiMapPin, FiCrosshair, FiSearch, FiCheck, FiFilter, FiUser, FiNavigation, FiTarget, FiCheckCircle } from 'react-icons/fi';

// Custom icons for map markers
const defaultIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const userIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const parkingIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const selectedIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-gold.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const searchIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-violet.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// Component to update map view when center changes
function ChangeMapView({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

// Component to draw a route between two points using leaflet-routing-machine
function DirectionLine({ from, to, label }) {
  const map = useMap();
  const routingControlRef = useRef(null);
  const userMarkerRef = useRef(null);
  
  useEffect(() => {
    if (!from || !to) return;
    
    // Create a routing control for road-based directions
    if (routingControlRef.current) {
      map.removeControl(routingControlRef.current);
    }
    
    // Remove existing user marker if any
    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
    }
    
    // Configure the routing control with custom styling
    routingControlRef.current = L.Routing.control({
      waypoints: [
        L.latLng(from[0], from[1]),
        L.latLng(to[0], to[1])
      ],
      routeWhileDragging: false,
      showAlternatives: false,
      fitSelectedRoutes: false,
      show: false, // Hide the text instructions
      lineOptions: {
        styles: [
          { color: '#4285f4', opacity: 0.8, weight: 5 },
          { color: '#ffffff', opacity: 0.3, weight: 8 }
        ],
        extendToWaypoints: true,
        missingRouteTolerance: 0
      },
      createMarker: function() { return null; } // Don't create default markers
    }).addTo(map);
    
    // Add a user location marker
    userMarkerRef.current = L.marker(from, { icon: userIcon }).addTo(map);
    userMarkerRef.current.bindPopup(label || "Your Location").openPopup();
    
    return () => {
      if (routingControlRef.current) {
        map.removeControl(routingControlRef.current);
      }
      if (userMarkerRef.current) {
        map.removeLayer(userMarkerRef.current);
      }
    };
  }, [map, from, to, label]);
  
  return null;
}

const OwnerFindParkingNearMe = () => {
  const [userLocation, setUserLocation] = useState(null);
  const [parkingSlots, setParkingSlots] = useState([]);
  const [filteredSlots, setFilteredSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loading, setLoading] = useState(false);
  const [mapCenter, setMapCenter] = useState([9.0192, 38.7525]); // Default to Addis Ababa
  const [nearestSlot, setNearestSlot] = useState(null);
  const [searchRadius, setSearchRadius] = useState(10); // km
  const [cityFilter, setCityFilter] = useState('');
  
  // Map search states
  const [mapSearchQuery, setMapSearchQuery] = useState('');
  const [mapSearchResults, setMapSearchResults] = useState([]);
  const [isSearchingMap, setIsSearchingMap] = useState(false);
  const [searchLocationMarker, setSearchLocationMarker] = useState(null);
  const [mapZoom, setMapZoom] = useState(13); // Add zoom state
  const mapRef = useRef(null); // Add map reference
  const [selectedParkingArea, setSelectedParkingArea] = useState(null);
  const [showReservationModal, setShowReservationModal] = useState(false);
  const [showSlotSelectionModal, setShowSlotSelectionModal] = useState(false);

  // Calculate distance between two points using Haversine formula
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Radius of the earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distance = R * c; // Distance in km
    return distance;
  };

  // Get user's current location
  const getCurrentLocation = () => {
    setLoading(true);
    
    // Check if location is stored in sessionStorage (from OwnerLanding page)
    const storedLocation = sessionStorage.getItem('userLocation');
    if (storedLocation) {
      try {
        const userPos = JSON.parse(storedLocation);
         setUserLocation(userPos);
         setMapCenter({ lat: userPos.lat, lng: userPos.lng });
         toast.success('📍 Location retrieved from session!');
        // Clear the stored location after using it
        sessionStorage.removeItem('userLocation');
        fetchParkingSlots(userPos.lat, userPos.lng);
        return;
      } catch (error) {
        console.error("Error parsing stored location:", error);
        // Continue with geolocation if parsing fails
      }
    }
    
    // Fall back to geolocation API if no stored location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const userPos = { lat: position.coords.latitude, lng: position.coords.longitude };
          setUserLocation(userPos);
          setMapCenter({ lat: userPos.lat, lng: userPos.lng });
          //toast.success('📍 Location detected successfully!');
          fetchParkingSlots(userPos.lat, userPos.lng);
        },
        (error) => {
          console.error('Geolocation error:', error);
          toast.error('Failed to get your location. Using default location.');
          fetchParkingSlots();
        }
      );
    } else {
      toast.error('Geolocation is not supported by this browser.');
      fetchParkingSlots();
    }
  };

  // Levenshtein distance algorithm for fuzzy string matching
  const levenshteinDistance = (a, b) => {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;

    const matrix = [];

    // Initialize matrix
    for (let i = 0; i <= b.length; i++) {
      matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
      matrix[0][j] = j;
    }

    // Fill matrix
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        const cost = a[j - 1] === b[i - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,      // deletion
          matrix[i][j - 1] + 1,      // insertion
          matrix[i - 1][j - 1] + cost // substitution
        );
      }
    }

    return matrix[b.length][a.length];
  };

  // Search for places using Nominatim (OpenStreetMap) with fuzzy matching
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
      
      // Sort results by Levenshtein distance to the query
      const sortedResults = formattedResults.sort((a, b) => {
        const distA = levenshteinDistance(query.toLowerCase(), a.name.toLowerCase());
        const distB = levenshteinDistance(query.toLowerCase(), b.name.toLowerCase());
        return distA - distB;
      });
      
      setMapSearchResults(sortedResults);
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
    
    // Set search location marker (different from user location)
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
    toast.info('Click "Set as My Location" to use this as your location');
  };

  // Use the searched location as the user location
  const useSearchedLocation = () => {
    if (searchLocationMarker) {
      const [lat, lng] = searchLocationMarker;
      const newLocation = { lat, lng };
      
      setUserLocation(newLocation);
      setMapCenter([lat, lng]);
      
      // Find nearest parking from this new location
      if (filteredSlots.length > 0) {
        findNearestSlot(filteredSlots, newLocation);
      }
      
      // Clear search location marker after using it
      setSearchLocationMarker(null);
      
      toast.success('📍 Location updated from search!');
    }
  };

  // Recenter map to user's current location
  const recenterToUserLocation = () => {
    if (userLocation) {
      const userPos = [userLocation.lat, userLocation.lng];
      setMapCenter(userPos);
      setMapZoom(15); // Zoom in when recentering
      
      // Focus on the map
      setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.setView(userPos, 15);
        }
      }, 100);
      
      toast.success('Map recentered to your location!');
    } else {
      // Get fresh location if not stored
      getCurrentLocation();
    }
  };

  // Handle debounced search input
  useEffect(() => {
    const timer = setTimeout(() => {
      searchPlaces(mapSearchQuery);
    }, 500); // 500ms debounce

    return () => clearTimeout(timer);
  }, [mapSearchQuery]);

  // Fetch parking slots from API
  const fetchParkingSlots = async (lat, lng) => {
    try {
      setLoading(true);
      const params = {
        has_coordinates: true
      };
      if (cityFilter) {
        params.city = cityFilter;
      }
      if (lat && lng) {
        params.lat = lat;
        params.lng = lng;
      }

      const response = await axios.get('http://localhost:8000/api/parking-slots/locations', { params });
      
      if (response.data.status === 'success') {
        const slots = response.data.data || [];
        setParkingSlots(slots);
        
        // Filter slots with coordinates
        const validSlots = slots.filter(slot => slot.has_coordinates);
        setFilteredSlots(validSlots);
        
        // Find nearest slot if user location is available
        if (userLocation && validSlots.length > 0) {
          findNearestSlot(validSlots, userLocation);
        }
        
        // Ensure map is properly centered after slots are loaded
         if (validSlots.length > 0) {
           // If user location is available, center on user
           if (userLocation) {
             setMapCenter({ lat: userLocation.lat, lng: userLocation.lng });
           } 
           // Otherwise center on the first parking slot
           else {
             const firstSlot = validSlots[0];
             setMapCenter({ 
               lat: parseFloat(firstSlot.latitude), 
               lng: parseFloat(firstSlot.longitude) 
             });
           }
           // Set appropriate zoom level
           setMapZoom(14);
         }
        
        //toast.success(`🎯 Found ${validSlots.length} parking areas!`);
      } else {
        toast.error('Failed to fetch parking locations');
      }
    } catch (error) {
      console.error('Error fetching parking slots:', error);
      toast.error('Failed to load parking locations');
    } finally {
      setLoading(false);
    }
  };

  // Find the nearest parking slot
  const findNearestSlot = (slots, userPos) => {
    let nearest = null;
    let minDistance = Infinity;

    slots.forEach(slot => {
      if (slot.latitude && slot.longitude) {
        const distance = calculateDistance(
          userPos.lat, userPos.lng,
          parseFloat(slot.latitude), parseFloat(slot.longitude)
        );
        
        // Add distance to slot object
        slot.distance = distance;
        
        if (distance < minDistance && distance <= searchRadius) {
          minDistance = distance;
          nearest = slot;
        }
      }
    });

    setNearestSlot(nearest);
    if (nearest) {
      setSelectedSlot(nearest);
      toast.success(`🎯 Nearest parking: ${nearest.location_name} (${minDistance.toFixed(2)} km away)`);
    } else {
      toast.info(`No parking areas found within ${searchRadius}km radius`);
    }
  };

  // Handle slot selection
  const handleSlotSelection = (slot) => {
    setSelectedSlot(slot);
    toast.info(`Selected: ${slot.location_name}`);
  };

  // Handle reservation for a specific parking area
  const handleReservation = (slot) => {
    setSelectedSlot(slot);
    setShowSlotSelectionModal(true);
  };
  
  // Handle slot selection from the modal
  const handleSlotSelect = (slot) => {
    setSelectedSlot(slot);
    setShowSlotSelectionModal(false);
    setShowReservationModal(true);
  };
  
  // Handle using a specific parking area for directions
  const handleUseThisParkingArea = (slot) => {
    setSelectedParkingArea(slot);
    setSelectedSlot(slot);
    toast.success(`Showing directions to ${slot.location_name}`);
  };
  
  // Clear selected parking area and return to nearest parking
  const handleClearSelectedParkingArea = () => {
    setSelectedParkingArea(null);
    toast.info('Showing directions to all nearby parking areas');
  };

  // Get slots with distances for display - only show nearest parking areas
  const getSlotsWithDistances = () => {
    if (!filteredSlots.length) return [];
    
    // Sort by distance if user location is available
    if (userLocation) {
      const sortedSlots = [...filteredSlots].sort((a, b) => {
        const distA = a.distance !== undefined ? a.distance : Infinity;
        const distB = b.distance !== undefined ? b.distance : Infinity;
        return distA - distB;
      });
      
      // Return only the top 5 nearest parking areas
      return sortedSlots.slice(0, 5);
    }
    
    return filteredSlots;
  };
  
  // Load user location and parking slots on component mount
  useEffect(() => {
    getCurrentLocation();
  }, []);
  
  // Automatically show directions when user location and nearest slot are available
  useEffect(() => {
    if (userLocation && nearestSlot) {
      // Set selected slot to nearest slot to show directions
      setSelectedSlot(nearestSlot);
    }
  }, [userLocation, nearestSlot]);

  return (
    <div className="owner-find-parking-container">
      <div className="owner-find-parking-header">
        <h1 className="owner-find-parking-title"><FiMap style={{ marginRight: 8 }} /> Find Parking Near Me</h1>
        <div className="owner-find-parking-header-buttons">
          <button 
            className="owner-find-parking-button"
            onClick={getCurrentLocation}
            disabled={loading}
          >
            {loading ? (
              <>
                <div className="owner-find-parking-spinner"></div>
                Locating...
              </>
            ) : (
              <>
                <FiMapPin />
                Find Nearby Parking
              </>
            )}
          </button>
        </div>
      </div>

      {/* Floating recenter button */}
      {userLocation && (
        <button className="owner-fab-recenter" title="Recenter to Me" onClick={recenterToUserLocation}>
          <FiCrosshair />
        </button>
      )}

      {/* Filters */}
      <div className="owner-find-parking-filters">
        {/* Location Search */}
        <div className="owner-find-parking-form-group owner-find-parking-search-group">
          <label className="owner-find-parking-form-label"><FiSearch style={{marginRight: 6}}/> Search Location:</label>
          <div className="owner-find-parking-search-container">
            <input
              type="text"
              className="owner-find-parking-form-input owner-find-parking-search-input"
              value={mapSearchQuery}
              onChange={(e) => setMapSearchQuery(e.target.value)}
              placeholder="Search for a place (e.g., 'Bole Airport', 'Meskel Square')..."
            />
            {isSearchingMap && (
              <div className="owner-find-parking-search-loading" style={{display:'flex',alignItems:'center',gap:6}}>
                <FiSearch /> Searching...
              </div>
            )}
            
            {/* Search Results */}
            {mapSearchResults.length > 0 && (
              <div className="owner-find-parking-search-results">
                {mapSearchResults.map((place) => (
                  <div
                    key={place.id}
                    className="owner-find-parking-search-result-item"
                    onClick={() => handlePlaceSelect(place)}
                  >
                    <div className="owner-find-parking-search-result-name" style={{display:'flex',alignItems:'center',gap:6}}>
                      <FiMapPin /> {place.name}
                    </div>
                    <div className="owner-find-parking-search-result-coords">
                      {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            {/* Use searched location button */}
            {searchLocationMarker && (
              <div className="owner-find-parking-search-action">
                <button
                  className="owner-find-parking-button owner-find-parking-button-success"
                  onClick={useSearchedLocation}
                >
                  <FiCheck /> Set as My Location
                </button>
              </div>
            )}
          </div>
        </div>
        
        <div className="owner-find-parking-form-group">
          <label className="owner-find-parking-form-label">Search Radius (km):</label>
          <input
            type="number"
            className="owner-find-parking-form-input"
            value={searchRadius}
            onChange={(e) => setSearchRadius(parseInt(e.target.value) || 10)}
            min="1"
            max="50"
          />
        </div>
        <div className="owner-find-parking-form-group">
          <label className="owner-find-parking-form-label">City Filter:</label>
          <input
            type="text"
            className="owner-find-parking-form-input"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            placeholder="Enter city name..."
          />
        </div>
        <button 
          className="owner-find-parking-button owner-find-parking-button-secondary"
          onClick={fetchParkingSlots}
          style={{margin:"0px",display:'inline-flex',alignItems:'center',gap:6}}
        >
          <FiFilter /> Apply Filters
        </button>
      </div>

      {/* User Location Info */}
      {userLocation && (
        <div className="owner-find-parking-location-info">
          <p className="owner-find-parking-location-text">
            📍 Your location: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
          </p>
          {nearestSlot && (
            <p className="owner-find-parking-coordinates">
              🎯 Nearest parking: {nearestSlot.location_name} ({nearestSlot.distance?.toFixed(2)} km)
            </p>
          )}
        </div>
      )}

      {/* Map */}
      {filteredSlots.length > 0 && (
        <div className="owner-find-parking-map-container">
          <MapContainer
            center={mapCenter}
            zoom={mapZoom}
            ref={mapRef}
            className="owner-find-parking-map"
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />
            
            {/* User location marker */}
            {userLocation && (
              <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
                <Popup>
                  <div>
                    <strong style={{display:'flex',alignItems:'center',gap:6}}><FiMapPin /> Your Location</strong>
                    <br />
                    Lat: {userLocation.lat.toFixed(4)}
                    <br />
                    Lng: {userLocation.lng.toFixed(4)}
                  </div>
                </Popup>
              </Marker>
            )}
            
            {/* Search location marker */}
            {searchLocationMarker && (
              <Marker position={searchLocationMarker} icon={searchIcon}>
                <Popup>
                  <div>
                    <strong style={{display:'flex',alignItems:'center',gap:6}}><FiSearch /> Search Location</strong>
                    <br />
                    Lat: {searchLocationMarker[0].toFixed(4)}
                    <br />
                    Lng: {searchLocationMarker[1].toFixed(4)}
                    <br />
                    <button 
                      onClick={useSearchedLocation}
                      style={{
                        padding: '4px 8px',
                        background: '#28a745',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        marginTop: '5px',
                        display:'inline-flex',
                        alignItems:'center',
                        gap:6
                      }}
                    >
                      <FiCheckCircle /> Set as My Location
                    </button>
                  </div>
                </Popup>
              </Marker>
            )}
            
            {/* Parking slot markers */}
            {filteredSlots.map(slot => {
              if (!slot.latitude || !slot.longitude) return null;
              
              const isSelected = selectedSlot?.id === slot.id;
              const isNearest = nearestSlot?.id === slot.id;
              
              return (
                <Marker
                  key={slot.id}
                  position={[parseFloat(slot.latitude), parseFloat(slot.longitude)]}
                  icon={isSelected ? selectedIcon : parkingIcon}
                  eventHandlers={{
                    click: () => handleSlotSelection(slot)
                  }}
                >
                  <Popup>
                    <div>
                      <strong>{slot.location_name}</strong>
                      <br />
                      <span style={{display:'inline-flex',alignItems:'center',gap:6}}><FiMapPin /> {slot.address}</span>
                      <br />
                      Status: <span className={`owner-find-parking-status-${slot.status}`}>{slot.status}</span>
                      {slot.distance && (
                        <>
                          <br />
                          <span style={{display:'inline-flex',alignItems:'center',gap:6}}><FiNavigation /> Distance: {slot.distance.toFixed(2)} km</span>
                        </>
                      )}
                      {isNearest && (
                        <>
                          <br />
                          <span className="owner-find-parking-nearest-badge" style={{display:'inline-flex',alignItems:'center',gap:6}}><FiTarget /> Nearest</span>
                        </>
                      )}
                      <div className="owner-find-parking-popup-buttons" style={{ marginTop: '10px' }}>
                        <button 
                          onClick={() => handleUseThisParkingArea(slot)}
                          style={{
                            padding: '4px 8px',
                            background: '#007bff',
                            color: 'white',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            marginRight: '5px'
                          }}
                        >
                          Use This Parking Area
                        </button>
                        {slot.status === 'available' && (
                          <button 
                            onClick={() => handleReservation(slot)}
                            style={{
                              padding: '4px 8px',
                              background: '#28a745',
                              color: 'white',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer'
                            }}
                          >
                            Make Reservation
                          </button>
                        )}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
            
            {/* Direction line to nearest parking if no specific parking area is selected */}
          {userLocation && nearestSlot && !selectedParkingArea && (
            <DirectionLine 
              from={[userLocation.lat, userLocation.lng]} 
              to={[parseFloat(nearestSlot.latitude), parseFloat(nearestSlot.longitude)]}
              label="Your Location"
            />
          )}
          
          {/* Direction line to selected parking area */}
          {userLocation && selectedParkingArea && (
            <>
              <DirectionLine 
                from={[userLocation.lat, userLocation.lng]} 
                to={[parseFloat(selectedParkingArea.latitude), parseFloat(selectedParkingArea.longitude)]}
                label="Your Location"
              />
              <div className="selected-parking-info-map">
                <button 
                  className="clear-selected-btn-map" 
                  onClick={handleClearSelectedParkingArea}
                >
                  Show All Parking Areas
                </button>
              </div>
            </>
          )}
            
            <ChangeMapView center={mapCenter} zoom={mapZoom} />
          </MapContainer>
        </div>
      )}
      
      {/* Slot Selection Modal */}
      {showSlotSelectionModal && selectedSlot && (
        <SlotSelectionModal
          parkingArea={selectedSlot}
          onClose={() => setShowSlotSelectionModal(false)}
          onSelectSlot={handleSlotSelect}
        />
      )}
      
      {/* Reservation Modal */}
      {showReservationModal && selectedSlot && (
        <OwnerReservationFlow 
          slot={selectedSlot} 
          onClose={() => setShowReservationModal(false)} 
        />
      )}

      {/* Parking Slots List */}
      <div className="owner-find-parking-slot-list">
        <h3>Available Parking Areas ({getSlotsWithDistances().length})</h3>
        {getSlotsWithDistances().length > 0 ? (
          getSlotsWithDistances().map(slot => (
            <div 
              key={slot.id} 
              className={`owner-find-parking-slot-item ${selectedSlot?.id === slot.id ? 'owner-find-parking-selected' : ''} ${nearestSlot?.id === slot.id ? 'owner-find-parking-nearest' : ''}`}
              onClick={() => handleSlotSelection(slot)}
            >
              <div className="owner-find-parking-slot-info">
                <h4 className="owner-find-parking-slot-name">
                  {slot.location_name}
                  {nearestSlot?.id === slot.id && (
                    <span className="owner-find-parking-nearest-badge">Nearest</span>
                  )}
                </h4>
                <p className="owner-find-parking-slot-address">{slot.address}</p>
                {slot.agent && (
                  <p className="owner-find-parking-slot-agent" style={{display:'flex',alignItems:'center',gap:6}}><FiUser /> Agent: {slot.agent.name}</p>
                )}
              </div>
              <div className="owner-find-parking-distance">
                {slot.distance ? (
                  <>
                    <p className="owner-find-parking-distance-value">{slot.distance.toFixed(2)} km</p>
                    <p className="owner-find-parking-distance-label">away</p>
                  </>
                ) : (
                  <p className="owner-find-parking-distance-value">N/A</p>
                )}
                {nearestSlot?.id === slot.id && (
                  <span className="owner-find-parking-nearest-badge">Nearest</span>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="owner-find-parking-no-slots">
            <div className="owner-find-parking-no-slots-icon">🅿️</div>
            <p>No parking areas found with coordinates.</p>
            <p>Try adjusting your search filters or check back later.</p>
          </div>
        )}
      </div>

     
    </div>
  );
};

export default OwnerFindParkingNearMe;