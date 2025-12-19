import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import api from '../../services/api';
import { toast } from 'react-toastify';
import '../FindParkingNearMe.css';
import SlotSelectionModal from './SlotSelectionModal';

// Fix Leaflet default markers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Create custom icons
const userIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const parkingIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const selectedIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-gold.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// Search location marker (red)
const searchIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const FindParkingNearMe = () => {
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

  // Haversine formula to calculate distance between two points
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Radius of the Earth in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distance = R * c; // Distance in kilometers
    return distance;
  };

  // Get user's current location
  const getCurrentLocation = () => {
    setLoading(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const userPos = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          setUserLocation(userPos);
          setMapCenter([userPos.lat, userPos.lng]);
          toast.success('📍 Location detected successfully!');
          fetchParkingSlots();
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

  // // ... existing code ...
// Update the component with proper positioning and z-index management
const FindParkingNearMe = () => {
  // ... existing code ...
  
  return (
    <div style={{ position: 'relative' }}>
      <div style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        gap: '10px',
        marginBottom: '20px'
      }}>
        <div style={{ position: 'relative' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for parking locations..."
            style={{
              padding: '10px',
              width: '100%',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontSize: '16px'
            }}
          />
          
          {suggestions.length > 0 && (
            <Dropdown 
              suggestions={suggestions} 
              onSelect={(suggestion) => {
                setSelectedLocation(suggestion);
                setSearchQuery(suggestion.description);
                setSuggestions([]);
              }} 
            />
          )}
        </div>
        
        <div style={{ 
          padding: '10px', 
          backgroundColor: '#f8f9fa', 
          borderRadius: '4px',
          border: '1px solid #ddd',
          zIndex: 2 // Ensure this appears above the map but below the dropdown
        }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ marginRight: '8px' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2C8.13 2 5 5.13 5 9C5 10.79 5.84 12.43 7.17 13.4L12 17.1L16.83 13.4C18.16 12.43 19 10.79 19 9C19 5.13 15.87 2 12 2Z" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 17.1V17.1" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 17.1V17.1" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div>
              <div style={{ fontWeight: 'bold' }}>Your location:</div>
              <div>{latitude}, {longitude}</div>
            </div>
          </div>
        </div>
      </div>
      
      <div style={{ 
        height: 'calc(100vh - 200px)', 
        position: 'relative',
        zIndex: 1 // Ensure map appears below the dropdown
      }}>
        {/* Map content would go here */}
        <div style={{ 
          width: '100%', 
          height: '100%', 
          background: '#f0f0f0',
          position: 'relative'
        }}>
          {/* Map visualization */}
        </div>
      </div>
    </div>
  );
};

// ... existing code ...earch for places using Nominatim (OpenStreetMap)
  const searchPlaces = async (query) => {
    if (!query.trim()) {
      setMapSearchResults([]);
      return;
    }// ... existing code ...
// Update the component with proper positioning and z-index management
const FindParkingNearMe = () => {
  // ... existing code ...
  
  return (
    <div style={{ position: 'relative' }}>
      <div style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        gap: '10px',// ... existing code ...
// Update the FindParkingNearMe component with proper positioning and z-index management
const FindParkingNearMe = () => {
  // ... existing state and methods ...
  
  return (
    <div style={{ position: 'relative' }}>
      <div style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        gap: '10px',
        marginBottom: '20px'
      }}>
        {/* Search input container */}
        <div style={{ 
          position: 'relative', 
          zIndex: 3 // Ensure search container appears above map
        }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for parking locations..."
            style={{
              padding: '10px',
              width: '100%',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontSize: '16px',
              boxSizing: 'border-box'
            }}
          />
          
          {/* Dropdown results */}
          {suggestions.length > 0 && (
            <div 
              style={{ 
                position: 'absolute', 
                top: '100%', 
                left: 0, 
                right: 0, 
                zIndex: 1000, // Ensure dropdown appears above everything else
                backgroundColor: 'white',
                border: '1px solid #ddd',
                borderRadius: '4px',
                maxHeight: '200px',
                overflowY: 'auto',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                marginTop: '5px'
              }}
            >
              {suggestions.map((suggestion, index) => (
                <div
                  key={index}
                  onClick={() => {
                    setSelectedLocation(suggestion);
                    setSearchQuery(suggestion.description);
                    setSuggestions([]);
                  }}
                  style={{
                    padding: '10px',
                    cursor: 'pointer',
                    borderBottom: '1px solid #eee',
                    transition: 'background-color 0.2s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f5f5f5'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2C8.13 2 5 5.13 5 9C5 10.79 5.84 12.43 7.17 13.4L12 17.1L16.83 13.4C18.16 12.43 19 10.79 19 9C19 5.13 15.87 2 12 2Z" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M12 17.1V17.1" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  <span>{suggestion.description}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        
        {/* Your location section */}
        <div style={{ 
          padding: '10px', 
          backgroundColor: '#f8f9fa', 
          borderRadius: '4px',
          border: '1px solid #ddd',
          zIndex: 2 // Ensure this appears above the map but below the dropdown
        }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ marginRight: '8px' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2C8.13 2 5 5.13 5 9C5 10.79 5.84 12.43 7.17 13.4L12 17.1L16.83 13.4C18.16 12.43 19 10.79 19 9C19 5.13 15.87 2 12 2Z" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 17.1V17.1" stroke="#dc2626" strokeWidth="I understand your concern. Let me directly implement the fix for the UI overlap issue in the `FindParkingNearMe.jsx` component.

```javascript
// ... existing code ...
// Update the FindParkingNearMe component with proper positioning and z-index management
const FindParkingNearMe = () => {
  // ... existing state and methods ...
  
  return (
    <div style={{ position: 'relative' }}>
      <div style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        gap: '10px',
        marginBottom: '20px'
      }}>
        {/* Search input container */}
        <div style={{ 
          position: 'relative', 
          zIndex: 3 // Ensure search container appears above map
        }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for parking locations..."
            style={{
              padding: '10px',
              width: '100%',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontSize: '16px',
              boxSizing: 'border-box'
            }}
          />
          
          {/* Dropdown results */}
          {suggestions.length > 0 && (
            <div 
              style={{ 
                position: 'absolute', 
                top: '100%', 
                left: 0, 
                right: 0, 
                zIndex: 1000, // Ensure dropdown appears above everything else
                backgroundColor: 'white',
                border: '1px solid #ddd',
                borderRadius: '4px',
                maxHeight: '200px',
                overflowY: 'auto',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                marginTop: '5px'
              }}
            >
              {suggestions.map((suggestion, index) => (
                <div
                  key={index}
                  onClick={() => {
                    setSelectedLocation(suggestion);
                    setSearchQuery(suggestion.description);
                    setSuggestions([]);
                  }}
                  style={{
                    padding: '10px',
                    cursor: 'pointer',
                    borderBottom: '1px solid #eee',
                    transition: 'background-color 0.2s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f5f5f5'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2C8.13 2 5 5.13 5 9C5 10.79 5.84 12.43 7.17 13.4L12 17.1L16.83 13.4C18.16 12.43 19 10.79 19 9C19 5.13 15.87 2 12 2Z" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M12 17.1V17.1" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  <span>{suggestion.description}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        
        {/* Your location section */}
        <div style={{ 
          padding: '10px', 
          backgroundColor: '#f8f9fa', 
          borderRadius: '4px',
          border: '1px solid #ddd',
          zIndex: 2 // Ensure this appears above the map but below the dropdown
        }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ marginRight: '8px' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2C8.13 2 5 5.13 5 9C5 10.79 5.84 12.43 7.17 13.4L12 17.1L16.83 13.4C18.16 12.43 19 10.79 19 9C19 5.13 15.87 2 12 2Z" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 17.1V17.1" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div>
              <div style={{ fontWeight: 'bold' }}>Your location:</div>
              <div>{latitude}, {longitude}</div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Map component */}
      <div style={{ 
        height: 'calc(100vh - 200px)', 
        position: 'relative',
        zIndex: 1 // Ensure map appears below the dropdown and "Your location" section
      }}>
        {/* Map content would go here */}
        <div style={{ 
          width: '100%', 
          height: '100%', 
          background: '#f0f0f0',
          position: 'relative'
        }}>
          {/* Map visualization */}
        </div>
      </div>
    </div>
  );
};

// ... existing code ...
        marginBottom: '20px'
      }}>
        <div style={{ position: 'relative' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for parking locations..."
            style={{
              padding: '10px',
              width: '100%',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontSize: '16px'
            }}
          />
          
          {suggestions.length > 0 && (
            <Dropdown 
              suggestions={suggestions} 
              onSelect={(suggestion) => {
                setSelectedLocation(suggestion);
                setSearchQuery(suggestion.description);
                setSuggestions([]);
              }} 
            />
          )}
        </div>
        
        <div style={{ 
          padding: '10px', 
          backgroundColor: '#f8f9fa', 
          borderRadius: '4px',
          border: '1px solid #ddd',
          zIndex: 2 // Ensure this appears above the map but below the dropdown
        }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ marginRight: '8px' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2C8.13 2 5 5.13 5 9C5 10.79 5.84 12.43 7.17 13.4L12 17.1L16.83 13.4C18.16 12.43 19 10.79 19 9C19 5.13 15.87 2 12 2Z" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 17.1V17.1" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 17.1V17.1" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div>
              <div style={{ fontWeight: 'bold' }}>Your location:</div>
              <div>{latitude}, {longitude}</div>
            </div>
          </div>
        </div>
      </div>
      
      <div style={{ 
        height: 'calc(100vh - 200px)', 
        position: 'relative',
        zIndex: 1 // Ensure map appears below the dropdown
      }}>
        {/* Map content would go here */}
        <div style={{ 
          width: '100%', 
          height: '100%', 
          background: '#f0f0f0',
          position: 'relative'
        }}>
          {/* Map visualization */}
        </div>
      </div>
    </div>
  );
};

// ... existing code ...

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

  // Fetch parking slots from API
  const fetchParkingSlots = async () => {
    try {
      const params = {
        has_coordinates: true
      };
      if (cityFilter) {
        params.city = cityFilter;
      }

      const response = await api.get('/parking-slots/locations', { params });
      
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
    
    // Focus map on selected parking slot
    if (slot.latitude && slot.longitude) {
      const slotLocation = [parseFloat(slot.latitude), parseFloat(slot.longitude)];
      setMapCenter(slotLocation);
      setMapZoom(16); // Zoom in to focus on the selected parking area
      
      // Focus on the map
      setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.setView(slotLocation, 16);
        }
      }, 100);
      
      if (userLocation) {
        const distance = calculateDistance(
          userLocation.lat, userLocation.lng,
          parseFloat(slot.latitude), parseFloat(slot.longitude)
        );
        toast.info(`📍 Selected: ${slot.location_name} (${distance.toFixed(2)} km away)`);
      } else {
        toast.info(`📍 Selected: ${slot.location_name}`);
      }
    }
  };

  // State for slot selection modal
  const [showSlotSelectionModal, setShowSlotSelectionModal] = useState(false);

  // Handle reservation
  const handleReservation = async () => {
    if (!selectedSlot) {
      toast.error('Please select a parking area first');
      return;
    }
    
    // Show the slot selection modal
    setShowSlotSelectionModal(true);
  };
  
  // Handle slot selection from the modal
  const handleSlotSelect = (slot) => {
    setSelectedSlot(slot);
    setShowSlotSelectionModal(false);
    toast.success(`Selected slot: ${slot.slot_number} at ${selectedSlot.location_name}`);
    // Here you would typically navigate to a reservation page or open a reservation modal
    // navigate(`/reserve/${selectedSlot.id}/${slot.id}`);
  };

  // Calculate and display slots with distances
  const getSlotsWithDistances = () => {
    if (!userLocation) return filteredSlots;
    
    return filteredSlots.map(slot => {
      if (slot.latitude && slot.longitude) {
        const distance = calculateDistance(
          userLocation.lat, userLocation.lng,
          parseFloat(slot.latitude), parseFloat(slot.longitude)
        );
        return { ...slot, distance };
      }
      return slot;
    }).sort((a, b) => (a.distance || Infinity) - (b.distance || Infinity));
  };

  return (
    <div className="find-parking-container">
      <div className="find-parking-header">
        <h1 className="find-parking-title">🅿️ Find Parking Near Me</h1>
        <div className="find-parking-header-buttons">
          <button 
            className="find-parking-button"
            onClick={getCurrentLocation}
            disabled={loading}
          >
            {loading ? (
              <>
                <div className="find-parking-spinner"></div>
                Locating...
              </>
            ) : (
              <>
                📍 Find Nearby Parking
              </>
            )}
          </button>
          {userLocation && (
            <button 
              className="find-parking-button find-parking-button-secondary"
              onClick={recenterToUserLocation}
            >
              🎯 Recenter to Me
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="find-parking-filters">
        {/* Location Search */}
        <div className="find-parking-form-group find-parking-search-group">
          <label className="find-parking-form-label">🔍 Search Location:</label>
          <div className="find-parking-search-container">
            <input
              type="text"
              className="find-parking-form-input find-parking-search-input"
              value={mapSearchQuery}
              onChange={(e) => setMapSearchQuery(e.target.value)}
              placeholder="Search for a place (e.g., 'Bole Airport', 'Meskel Square')..."
            />
            {isSearchingMap && (
              <div className="find-parking-search-loading">
                🔍 Searching...
              </div>
            )}
            
            {/* Search Results */}
            {mapSearchResults.length > 0 && (
              <div className="find-parking-search-results">
                {mapSearchResults.map((place) => (
                  <div
                    key={place.id}
                    className="find-parking-search-result-item"
                    onClick={() => handlePlaceSelect(place)}
                  >
                    <div className="find-parking-search-result-name">
                      📍 {place.name}
                    </div>
                    <div className="find-parking-search-result-coords">
                      {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            {/* Use searched location button */}
            {searchLocationMarker && (
              <div className="find-parking-search-action">
                <button
                  className="find-parking-button find-parking-button-success"
                  onClick={useSearchedLocation}
                >
                  ✅ Set as My Location
                </button>
              </div>
            )}
          </div>
        </div>
        
        <div className="find-parking-form-group">
          <label className="find-parking-form-label">Search Radius (km):</label>
          <input
            type="number"
            className="find-parking-form-input"
            value={searchRadius}
            onChange={(e) => setSearchRadius(parseInt(e.target.value) || 10)}
            min="1"
            max="50"
          />
        </div>
        <div className="find-parking-form-group">
          <label className="find-parking-form-label">City Filter:</label>
          <input
            type="text"
            className="find-parking-form-input"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            placeholder="Enter city name..."
          />
        </div>
        <button 
          className="find-parking-button find-parking-button-secondary"
          onClick={fetchParkingSlots}
        >
          🔍 Apply Filters
        </button>
      </div>

      {/* User Location Info */}
      {userLocation && (
        <div className="find-parking-location-info">
          <p className="find-parking-location-text">
            📍 Your location: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
          </p>
          {nearestSlot && (
            <p className="find-parking-coordinates">
              🎯 Nearest parking: {nearestSlot.location_name} ({nearestSlot.distance?.toFixed(2)} km)
            </p>
          )}
        </div>
      )}

      {/* Map */}
      {filteredSlots.length > 0 && (
        <div className="find-parking-map-container">
          <MapContainer
            center={mapCenter}
            zoom={mapZoom}
            ref={mapRef}
            className="find-parking-map"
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
                    <strong>📍 Your Location</strong>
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
                    <strong>🔍 Search Location</strong>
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
                        marginTop: '5px'
                      }}
                    >
                      Set as My Location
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
                      📍 {slot.address}
                      <br />
                      Status: <span className={`find-parking-status-${slot.status}`}>{slot.status}</span>
                      {slot.distance && (
                        <>
                          <br />
                          📏 Distance: {slot.distance.toFixed(2)} km
                        </>
                      )}
                      {isNearest && (
                        <>
                          <br />
                          <span className="find-parking-nearest-badge">🎯 Nearest</span>
                        </>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </div>
      )}

      {/* Parking Slots List */}
      <div className="find-parking-slot-list">
        <h3>Available Parking Areas ({getSlotsWithDistances().length})</h3>
        {getSlotsWithDistances().length > 0 ? (
          getSlotsWithDistances().map(slot => (
            <div
              key={slot.id}
              className={`find-parking-slot-item ${
                selectedSlot?.id === slot.id ? 'selected' : ''
              } ${
                nearestSlot?.id === slot.id ? 'nearest' : ''
              }`}
              onClick={() => handleSlotSelection(slot)}
            >
              <div className="find-parking-slot-info">
                <h4>{slot.location_name}</h4>
                <p className="find-parking-slot-address">{slot.address}</p>
                {slot.agent && (
                  <p className="find-parking-slot-agent">👤 Agent: {slot.agent.name}</p>
                )}
              </div>
              <div className="find-parking-distance">
                {slot.distance ? (
                  <>
                    <p className="find-parking-distance-value">{slot.distance.toFixed(2)} km</p>
                    <p className="find-parking-distance-label">away</p>
                  </>
                ) : (
                  <p className="find-parking-distance-value">N/A</p>
                )}
                {nearestSlot?.id === slot.id && (
                  <span className="find-parking-nearest-badge">Nearest</span>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="find-parking-no-slots">
            <div className="find-parking-no-slots-icon">🅿️</div>
            <p>No parking areas found with coordinates.</p>
            <p>Try adjusting your search filters or check back later.</p>
          </div>
        )}
      </div>

      {/* Slot Selection Modal */}
      {showSlotSelectionModal && selectedSlot && (
        <SlotSelectionModal
          parkingArea={selectedSlot}
          onClose={() => setShowSlotSelectionModal(false)}
          onSelectSlot={handleSlotSelect}
        />
      )}
      
      {/* Reservation Button */}
      {selectedSlot && (
        <div className="find-parking-reservation-section">
          <div className="find-parking-success">
            ✅ Selected: {selectedSlot.location_name}
            {selectedSlot.distance && (
              <span> ({selectedSlot.distance.toFixed(2)} km away)</span>
            )}
          </div>
          <button 
            className="find-parking-reserve-button"
            onClick={handleReservation}
          >
            🎫 Make Reservation
          </button>
        </div>
      )}
    </div>
  );
};

export default FindParkingNearMe;