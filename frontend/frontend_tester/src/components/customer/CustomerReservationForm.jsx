import React, { useState, useRef, useEffect } from 'react';
import { toast, ToastContainer } from 'react-toastify';
// reservationService not needed in this component; slot selection and payment handled in modal
import { carService } from '../../services/api';
import api from '../../services/api';
import 'react-toastify/dist/ReactToastify.css';
import './CustomerReservationForm.css';
import SlotSelectionModal from './SlotSelectionModal';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet-routing-machine';


// marker icons (reuse same external colored markers used by owner component)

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

// Component to draw a route using leaflet-routing-machine
function DirectionLine({ from, to, label }) {
  const map = useMap();
  const routingControlRef = useRef(null);
  const userMarkerRef = useRef(null);

  useEffect(() => {
    if (!from || !to || !map) return;

    // remove existing control if present
    if (routingControlRef.current) {
      try { map.removeControl(routingControlRef.current); } catch (err) { console.debug('removeControl failed', err); }
      routingControlRef.current = null;
    }

    if (userMarkerRef.current) {
      try { map.removeLayer(userMarkerRef.current); } catch (err) { console.debug('removeLayer failed', err); }
      userMarkerRef.current = null;
    }

    // add routing control
    routingControlRef.current = L.Routing.control({
      waypoints: [L.latLng(from[0], from[1]), L.latLng(to[0], to[1])],
      routeWhileDragging: false,
      showAlternatives: false,
      fitSelectedRoutes: true,
      show: false,
      lineOptions: {
        styles: [ { color: '#4285f4', opacity: 0.9, weight: 5 }, { color: '#ffffff', opacity: 0.4, weight: 8 } ]
      },
      createMarker: function() { return null; }
    }).addTo(map);

    // add a marker for the 'from' location
    userMarkerRef.current = L.marker(from, { icon: userIcon }).addTo(map);
    if (label) userMarkerRef.current.bindPopup(label);

    return () => {
      if (routingControlRef.current) {
        try { map.removeControl(routingControlRef.current); } catch (err) { console.debug('removeControl failed', err); }
        routingControlRef.current = null;
      }
      if (userMarkerRef.current) {
        try { map.removeLayer(userMarkerRef.current); } catch (err) { console.debug('removeLayer failed', err); }
        userMarkerRef.current = null;
      }
    };
  }, [from, to, map, label]);

  return null;
}

const CustomerReservationForm = ({ onReservationMade }) => {
  console.log('[CustomerReservationForm] render start');
  const [selectedParkingArea, setSelectedParkingArea] = useState(null);
  const [plateNumber, setPlateNumber] = useState('');
  const [_selectedSlot, _setSelectedSlot] = useState(null);
  
  const [isPlateLocked, setIsPlateLocked] = useState(false);
  
  const [loading, setLoading] = useState(true);
  
  const [userLocation, setUserLocation] = useState(null);
  const [filteredSlots, setFilteredSlots] = useState([]);
  const [nearestSlot, setNearestSlot] = useState(null);
  const [showSlotModal, setShowSlotModal] = useState(false);
  const [searchRadius, setSearchRadius] = useState(10);
  const [loadingLocations, setLoadingLocations] = useState(false);

  // New state for parking area search
  const [parkingAreaSearchQuery, setParkingAreaSearchQuery] = useState('');
  
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const inputRef = useRef(null);

  const fetchParkingSlots = React.useCallback(async (userPos = null) => {
    try {
      setLoadingLocations(true);
      const params = { has_coordinates: true }; // Removed cityFilter dependency
      const resp = await api.get('/parking-slots/locations', { params });
      console.debug('[CustomerReservationForm] /parking-slots/locations response:', resp && resp.data);
      if (resp.data && (resp.data.data || resp.data)) {
        const slots = resp.data.data || resp.data;
        const validSlots = (slots || []).filter(s => {
          const ok = s.latitude && s.longitude;
          if (!ok) console.debug('[CustomerReservationForm] skipping slot (missing coords):', s);
          return ok;
        });
        console.debug('[CustomerReservationForm] validSlots after filtering:', validSlots);
        // attach distance if userPos
        if (userPos) {
          validSlots.forEach(slot => {
            slot.distance = calculateDistance(userPos.lat, userPos.lng, parseFloat(slot.latitude), parseFloat(slot.longitude));
          });
          validSlots.sort((a,b) => (a.distance || Infinity) - (b.distance || Infinity));
          setNearestSlot(validSlots[0] || null);
          if (validSlots[0]) setSelectedParkingArea(validSlots[0]);
        }
        setFilteredSlots(validSlots);
      } else {
        setFilteredSlots([]);
      }
    } catch (err) {
      console.error('Failed to fetch parking locations', err);
      toast.error('Failed to load parking locations');
    } finally {
      setLoadingLocations(false);
    }
  }, []);

  useEffect(() => {
    // Initially fetch parking locations (without geolocation) to populate the list
    const init = async () => {
      try {
        setLoading(true);
        console.log('[CustomerReservationForm] init -> calling fetchParkingSlots(null)');
        await fetchParkingSlots(null);
      } finally {
        setLoading(false);
      }
    };
    init();

    // Attempt to autofill plate number using logged-in customer email
    const tryAutofillPlate = async () => {
      try {
        const userEmail = localStorage.getItem('UserEmail');
        if (!userEmail) return;

        // Call customer-only endpoint to get reservation activity which returns plate_number
        const resp = await api.post('/customer/reservation-activity', { email: userEmail, page: 1, per_page: 1 });
        if (resp && resp.data && resp.data.plate_number) {
          setPlateNumber(resp.data.plate_number);
          setIsPlateLocked(true);
        }
      } catch (err) {
        // If unauthenticated or any error, just ignore and keep plate editable
        console.debug('Autofill plate failed (user may be unauthenticated):', err?.response?.status || err.message);
      }
    };

    tryAutofillPlate();
  }, [fetchParkingSlots]);

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  const getCurrentLocation = () => {
    setLoadingLocations(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((position) => {
        const userPos = { lat: position.coords.latitude, lng: position.coords.longitude };
        setUserLocation(userPos);
        // fetch nearby slots using this location
        fetchParkingSlots(userPos);
      }, (err) => {
        console.error('Geolocation error', err);
        toast.error('Unable to get current location');
      }, { enableHighAccuracy: true, timeout: 10000 });
    } else {
      toast.error('Geolocation not supported');
    }
    setLoadingLocations(false);
  };

  const handleAreaClick = async (area) => {
    setSelectedParkingArea(area);
  _setSelectedSlot(null);
    console.log('[CustomerReservationForm] handleAreaClick - area:', area);
    // Open modal; modal will fetch slots itself from /slots/parking-slot-id
    setShowSlotModal(true);
  };

  const handlePlateChange = async (e) => {
    // If plate is locked by autofill, ignore manual changes
    if (isPlateLocked) return;

    const value = e.target.value.toUpperCase();
    setPlateNumber(value);
    if (value.length >= 2) {
      setIsSearching(true);
      try {
        const response = await carService.autocompleteCars(value);
        if (response.data && response.data.success && response.data.cars) {
          setSuggestions(response.data.cars);
          setShowSuggestions(response.data.cars.length > 0);
        } else {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      } catch (err) {
        console.error('Autocomplete error', err);
      } finally {
        setIsSearching(false);
      }
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleSlotSelect = async (slot) => {
    _setSelectedSlot(slot);
  };

  // Filter parking areas based on search query and limit to 5 areas
  const getFilteredParkingAreas = () => {
    let areas;
    if (!parkingAreaSearchQuery.trim()) {
      areas = filteredSlots;
    } else {
      const query = parkingAreaSearchQuery.toLowerCase().trim();
      areas = filteredSlots.filter(area => 
        (area.location_name && area.location_name.toLowerCase().includes(query)) ||
        (area.address && area.address.toLowerCase().includes(query)) ||
        (area.city && area.city.toLowerCase().includes(query)) ||
        (area.sub_city && area.sub_city.toLowerCase().includes(query)) ||
        (area.woreda && area.woreda.toLowerCase().includes(query))
      );
    }
    
    // Limit to only 5 parking areas
    return areas.slice(0, 5);
  };

  if (loading) {
    return <div className="customer-reservation-loading">Loading...</div>;
  }

  // Get filtered parking areas for display
  const displaySlots = getFilteredParkingAreas();

  return (
    <div className="customer-reservation">
      <div className="customer-reservation-header">
        <h2>Customer - Make a Reservation</h2>
      </div>

     

      <div className="form-group">
        <label>Parking Area *</label>

        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <button 
            type="button" 
            className="find-nearby-btn" 
            onClick={() => getCurrentLocation()} 
            disabled={loadingLocations}
          >
            {loadingLocations ? (
              <>
                <span className="spinner-small"></span>
                Locating...
              </>
            ) : (
              <>
                <span className="location-icon">📍</span>
                Find Nearby Parking
              </>
            )}
          </button>

        </div>

        {/* Map + list view: show map with markers and a right-hand list */}
        <div className="map-and-list" style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
              {/* Parking area search bar moved here */}
              <div className="search-autocomplete" style={{ flex: 1, position: 'relative' }}>
                <input
                  type="text"
                  placeholder="Search parking areas..."
                  value={parkingAreaSearchQuery}
                  onChange={(e) => setParkingAreaSearchQuery(e.target.value)}
                  className="form-control"
                  style={{ 
                    width: '100%', 
                    padding: '12px 40px 12px 14px',
                    border: '1px solid #ddd',
                    borderRadius: '8px',
                    fontSize: '16px',
                    outline: 'none',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
                  }}
                />
                <button
                  type="button"
                  className="search-iicon-btn"
                  aria-label="Search"
                  
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z" stroke="#64748b" strokeWidth="2"/>
                    <path d="M21 21l-4.3-4.3" stroke="#64748b" strokeWidth="2" strokeLinecap="round"/>
                  </svg>
                </button>
                {parkingAreaSearchQuery && (
                  <button
                    type="button"
                    className="clear-search-btn"
                    aria-label="Clear search"
                    onClick={() => setParkingAreaSearchQuery('')}
                    style={{
                      position: 'absolute',
                      right: '32px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '4px'
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <circle cx="12" cy="12" r="10" stroke="#64748b" strokeWidth="2"/>
                      <line x1="8" y1="8" x2="16" y2="16" stroke="#64748b" strokeWidth="2" strokeLinecap="round"/>
                      <line x1="16" y1="8" x2="8" y2="16" stroke="#64748b" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                  </button>
                )}
              </div>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setParkingAreaSearchQuery('')}>Clear</button>
            </div>
            <MapContainer center={[9.0192, 38.7525]} zoom={13} style={{ height: '800px', width: '100%' }}>
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {userLocation && (
                <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
                  <Popup>Your location</Popup>
                </Marker>
              )}
              {userLocation && selectedParkingArea && (
                <DirectionLine from={[userLocation.lat, userLocation.lng]} to={[parseFloat(selectedParkingArea.latitude), parseFloat(selectedParkingArea.longitude)]} label={'Your Location'} />
              )}
              {filteredSlots.map(area => (
                <Marker key={area.id} position={[parseFloat(area.latitude), parseFloat(area.longitude)]} icon={selectedParkingArea?.id === area.id ? selectedIcon : parkingIcon} eventHandlers={{ click: () => handleAreaClick(area) }}>
                  <Popup>
                    <div style={{ fontWeight: 700 }}>{area.location_name}</div>
                    <div style={{ fontSize: 12 }}>{area.address}</div>
                    <div style={{ marginTop: 6 }}><button className="btn btn-sm btn-primary" onClick={() => handleAreaClick(area)}>Select Area</button></div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>

          <div style={{ width: 360, maxHeight: 800, overflowY: 'auto' }}>
            {/* Display filtered parking areas */}
            {displaySlots.length > 0 ? (
              <div className="slots-list">
                {displaySlots.map(area => (
                  <div key={area.id} className={`parking-area-card ${selectedParkingArea?.id === area.id ? 'selected' : ''}`} onClick={() => handleAreaClick(area)}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <div>
                        <strong>{area.location_name}</strong>
                        <div style={{ fontSize: 12, color: '#555' }}>{area.address}</div>
                        {area.agent && <div style={{ fontSize: 12 }}>👤 {area.agent.name}</div>}
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        {area.distance ? <div className="distance">{area.distance.toFixed(2)} km</div> : <div>N/A</div>}
                        {nearestSlot?.id === area.id && <div className="nearest-tag">🎯 Nearest</div>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ marginTop: 8 }}>
                <small>No parking areas match your search. Try a different search term.</small>
              </div>
            )}
          </div>
        </div>
      </div>

          {/* Slot grid and inline payment removed - use modal for slot selection and payment */}

          {/* Slot modal - shows when showSlotModal is true */}
          {showSlotModal && (
            <SlotSelectionModal
              parkingArea={selectedParkingArea}
              onClose={() => setShowSlotModal(false)}
              plateNumber={plateNumber}
              onReservationComplete={(slot) => { _setSelectedSlot(slot); setShowSlotModal(false); handleSlotSelect(slot); if (onReservationMade) onReservationMade(); }}
              onSelectSlot={(slot) => { _setSelectedSlot(slot); setShowSlotModal(false); handleSlotSelect(slot); }}
            />
          )}

     
      <ToastContainer position="top-right" autoClose={4000} />
    </div>
  );
};

export default CustomerReservationForm;