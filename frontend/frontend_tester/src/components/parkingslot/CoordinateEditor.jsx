import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, Popup } from 'react-leaflet';
import L from 'leaflet';
import { toast } from 'react-toastify';
import { debounce } from 'lodash';
import './CoordinateEditor.css';

// Simple Leaflet setup without complex icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Levenshtein distance algorithm for fuzzy search
const levenshteinDistance = (str1, str2) => {
  const matrix = [];
  const len1 = str1.length;
  const len2 = str2.length;

  // Initialize matrix
  for (let i = 0; i <= len2; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= len1; j++) {
    matrix[0][j] = j;
  }

  // Fill matrix
  for (let i = 1; i <= len2; i++) {
    for (let j = 1; j <= len1; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }

  return matrix[len2][len1];
};

// Fuzzy search similarity calculator with Ethiopian location support
const calculateSimilarity = (search, target) => {
  // Normalize strings for comparison with Ethiopian-specific handling
  const normalizeString = (str) => {
    return str.toLowerCase()
      .replace(/[^a-z0-9\s]/g, '') // Remove special characters
      .replace(/\bst\.?\b/g, 'saint') // Convert st. to saint
      .replace(/\bmichel\b/g, 'michael') // Common spelling variation
      .replace(/\bchurch\b/g, 'church') // Normalize church
      .replace(/\baddis\s+ababa\b/g, 'addisababa') // Handle city name
      .replace(/\bethiopia\b/g, '') // Remove country name for comparison
      .replace(/\s+/g, ' ') // Normalize spaces
      .trim();
  };

  const normalizedSearch = normalizeString(search);
  const normalizedTarget = normalizeString(target);

  // If exact match, return highest score
  if (normalizedSearch === normalizedTarget) {
    return 1.0;
  }

  // Calculate Levenshtein distance
  const distance = levenshteinDistance(normalizedSearch, normalizedTarget);
  const maxLength = Math.max(normalizedSearch.length, normalizedTarget.length);
  
  // Convert distance to similarity score (0-1)
  const similarity = 1 - (distance / maxLength);

  // Enhanced word matching for Ethiopian locations
  const searchWords = normalizedSearch.split(' ').filter(w => w.length > 1);
  const targetWords = normalizedTarget.split(' ').filter(w => w.length > 1);
  
  let wordMatches = 0;
  let partialMatches = 0;
  
  searchWords.forEach(searchWord => {
    targetWords.forEach(targetWord => {
      if (searchWord === targetWord) {
        wordMatches += 1; // Exact word match
      } else if (targetWord.includes(searchWord) && searchWord.length > 2) {
        partialMatches += 0.7; // Partial match for longer words
      } else if (searchWord.includes(targetWord) && targetWord.length > 2) {
        partialMatches += 0.5; // Reverse partial match
      } else if (levenshteinDistance(searchWord, targetWord) <= 1 && searchWord.length > 3) {
        partialMatches += 0.6; // Single character difference
      }
    });
  });

  // Calculate word match bonus
  const totalMatches = wordMatches + partialMatches;
  const maxWords = Math.max(searchWords.length, targetWords.length);
  const wordBonus = maxWords > 0 ? (totalMatches / maxWords) * 0.4 : 0;
  
  // Bonus for containing key search terms
  let keywordBonus = 0;
  if (searchWords.some(word => word.length > 3 && normalizedTarget.includes(word))) {
    keywordBonus = 0.2;
  }
  
  // Combine all scores
  const finalScore = Math.min(1.0, similarity + wordBonus + keywordBonus);
  
  return finalScore;
};

// Generate search suggestions based on similarity
const generateSearchSuggestion = (originalQuery, bestMatch) => {
  if (!bestMatch) return null;
  
  const similarity = calculateSimilarity(originalQuery, bestMatch.name);
  
  // Only suggest if there's a reasonable match but not exact
  if (similarity > 0.4 && similarity < 0.95) {
    return {
      original: originalQuery,
      suggested: bestMatch.name,
      place: bestMatch
    };
  }
  
  return null;
};

// Popular Ethiopian landmarks for suggestions
const popularEthiopianLocations = [
  'Bole International Airport',
  'Meskel Square',
  'National Palace',
  'Holy Trinity Cathedral',
  'Merkato',
  'Piazza',
  'Addis Ababa University',
  'Bole Medhane Alem Church',
  'St. George Cathedral',
  'Entoto Park',
  'Churchill Avenue',
  'Mexico Square',
  'Kazanchis',
  'Arat Kilo',
  'Sidist Kilo'
];

const CoordinateEditor = ({ 
  isOpen, 
  onClose, 
  parkingArea, 
  onSave, 
  mode = 'edit' // 'add' or 'edit'
}) => {
  const [coordinates, setCoordinates] = useState({
    latitude: '',
    longitude: ''
  });
  const [mapCenter, setMapCenter] = useState([9.0192, 38.7525]); // Default to Addis Ababa
  const [markerPosition, setMarkerPosition] = useState(null);
  const [mapZoom, setMapZoom] = useState(13);
  const [loading, setLoading] = useState(false);
  const mapRef = useRef(null);
  
  // Map search states
  const [mapSearchQuery, setMapSearchQuery] = useState('');
  const [mapSearchResults, setMapSearchResults] = useState([]);
  const [isSearchingMap, setIsSearchingMap] = useState(false);
  const [searchLocationMarker, setSearchLocationMarker] = useState(null);
  const [searchSuggestion, setSearchSuggestion] = useState(null);
  const [showSuggestion, setShowSuggestion] = useState(false);

  // Initialize coordinates if editing existing area
  useEffect(() => {
    if (parkingArea && mode === 'edit') {
      if (parkingArea.latitude && parkingArea.longitude) {
        const lat = parseFloat(parkingArea.latitude);
        const lng = parseFloat(parkingArea.longitude);
        
        setCoordinates({
          latitude: lat.toFixed(7),
          longitude: lng.toFixed(7)
        });
        
        const position = [lat, lng];
        setMarkerPosition(position);
        setMapCenter(position);
        setMapZoom(15);
        
        // Show notification about existing coordinates
        // setTimeout(() => {
        //   toast.info(
        //     `📍 Loaded existing coordinates for ${parkingArea.location_name || 'parking area'}`,
        //     { autoClose: 3000 }
        //   );
        // }, 500);
      }
    }
  }, [parkingArea, mode]);

  // Focus map on coordinates when modal opens
  useEffect(() => {
    if (isOpen && mapRef.current && markerPosition) {
      setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.setView(markerPosition, 15);
          if (mode === 'edit') {
           // toast.success('🎯 Map focused on current coordinates - Click to update location');
          } else {
          //  toast.success('📍 Map focused on selected coordinates');
          }
        }
      }, 300); // Delay to ensure map is fully rendered
    }
  }, [isOpen, markerPosition, mode]);

  // Map click handler component
  const MapClickHandler = () => {
    useMapEvents({
      click: (e) => {
        const { lat, lng } = e.latlng;
        const position = [lat, lng];
        
        setMarkerPosition(position);
        setCoordinates({
          latitude: lat.toFixed(7),
          longitude: lng.toFixed(7)
        });
        
        // Clear search location marker when clicking on map
        setSearchLocationMarker(null);
        
        toast.success('📍 Coordinates updated from map click');
      },
    });
    return null;
  };

  // Handle coordinate input changes
  const handleCoordinateChange = (field, value) => {
    setCoordinates(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Update marker position if both coordinates are valid
    const lat = field === 'latitude' ? parseFloat(value) : parseFloat(coordinates.latitude);
    const lng = field === 'longitude' ? parseFloat(value) : parseFloat(coordinates.longitude);
    
    if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      const position = [lat, lng];
      setMarkerPosition(position);
      setMapCenter(position);
      setMapZoom(15);
    }
  };

  // Get user's current location
  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          const userLocation = [lat, lng];
          
          setCoordinates({
            latitude: lat.toFixed(7),
            longitude: lng.toFixed(7)
          });
          setMarkerPosition(userLocation);
          setMapCenter(userLocation);
          setMapZoom(16);
          
          // Clear search location marker
          setSearchLocationMarker(null);
          
          toast.success('📍 Location detected successfully! Click Save to apply.');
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

  // Manual search function (triggered by Find button)
  const searchPlaces = () => {
    if (!mapSearchQuery.trim()) {
      setMapSearchResults([]);
      setSearchSuggestion(null);
      setShowSuggestion(false);
      return;
    }
    
    // Call the search immediately when Find button is clicked
    performSearch(mapSearchQuery);
  };

  // Actual search implementation (debounced)
  const performSearch = async (query) => {
    if (!query.trim()) {
      setMapSearchResults([]);
      setSearchSuggestion(null);
      setShowSuggestion(false);
      return;
    }

    setIsSearchingMap(true);
    try {
      // Multiple search strategies for Ethiopian locations
      const searchStrategies = [
        // Strategy 1: Exact search with Ethiopia context
        `${query}, Addis Ababa, Ethiopia`,
        // Strategy 2: Just the query with country filter
        query,
        // Strategy 3: Individual words with OR logic
        query.split(' ').filter(word => word.length > 2).join(' OR '),
        // Strategy 4: Common Ethiopian location patterns
        query.replace(/st\.?\s*/gi, 'saint ').replace(/michel/gi, 'michael'),
        // Strategy 5: Without country restriction for broader search
        query
      ];

      let allResults = [];
      
      for (let i = 0; i < searchStrategies.length && allResults.length < 10; i++) {
        const searchQuery = searchStrategies[i];
        const countryCode = i === 4 ? '' : '&countrycodes=et'; // Last strategy without country restriction
        
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=8${countryCode}&addressdetails=1&dedupe=1`
          );
          const results = await response.json();
          
          if (results && results.length > 0) {
            allResults = allResults.concat(results);
            console.log(`Strategy ${i + 1} found ${results.length} results for: ${searchQuery}`);
          }
        } catch (error) {
          console.warn(`Search strategy ${i + 1} failed:`, error);
          continue;
        }
      }
      
      // Remove duplicates based on place_id
      const uniqueResults = allResults.filter((result, index, self) => 
        index === self.findIndex(r => r.place_id === result.place_id)
      );
      
      // Format results with similarity scores
      const formattedResults = uniqueResults.map(result => ({
        id: result.place_id,
        name: result.display_name,
        lat: parseFloat(result.lat),
        lng: parseFloat(result.lon),
        type: result.type,
        importance: result.importance || 0.5,
        similarity: calculateSimilarity(query, result.display_name)
      }));
      
      // Sort by similarity score combined with importance
      const sortedResults = formattedResults
        .filter(result => result.similarity > 0.2) // More lenient similarity threshold
        .sort((a, b) => {
          // Combine similarity (60%) and importance (40%)
          const scoreA = (a.similarity * 0.6) + (a.importance * 0.4);
          const scoreB = (b.similarity * 0.6) + (b.importance * 0.4);
          return scoreB - scoreA;
        })
        .slice(0, 8); // Limit to top 8 results
      
      // Generate search suggestion if needed
      const bestMatch = sortedResults[0];
      const suggestion = generateSearchSuggestion(query, bestMatch);
      
      if (suggestion && sortedResults.length > 0 && bestMatch.similarity > 0.4) {
        setSearchSuggestion(suggestion);
        setShowSuggestion(true);
      } else {
        setSearchSuggestion(null);
        setShowSuggestion(false);
      }
      
      setMapSearchResults(sortedResults);
      
      // Show helpful message based on results
      if (sortedResults.length === 0) {
        // Find suggested popular locations based on similarity
        const suggestions = popularEthiopianLocations
          .map(location => ({
            name: location,
            similarity: calculateSimilarity(query, location)
          }))
          .filter(s => s.similarity > 0.3)
          .sort((a, b) => b.similarity - a.similarity)
          .slice(0, 3)
          .map(s => s.name);

        let message = `No matches found for "${query}"`;
        
        if (suggestions.length > 0) {
          message += `. Try: ${suggestions.join(', ')}`;
        }
        
        // Reduced toast spam - only show if different from last search
        if (!performSearch.lastQuery || performSearch.lastQuery !== query) {
          toast.info(message, { autoClose: 4000 });
          performSearch.lastQuery = query;
        }
      }
      
    } catch (error) {
      console.error('Error searching places:', error);
      toast.error('Search service temporarily unavailable. Please try again or set coordinates manually.');
      setMapSearchResults([]);
      setSearchSuggestion(null);
      setShowSuggestion(false);
    } finally {
      setIsSearchingMap(false);
    }
  };

  // Handle search suggestion acceptance
  const handleAcceptSuggestion = () => {
    if (searchSuggestion) {
      setMapSearchQuery(searchSuggestion.suggested);
      setShowSuggestion(false);
      // Automatically select the suggested place
      handlePlaceSelect(searchSuggestion.place);
    }
  };

  // Handle search suggestion dismissal
  const handleDismissSuggestion = () => {
    setShowSuggestion(false);
    setSearchSuggestion(null);
  };

  // Handle place selection from search results
  const handlePlaceSelect = (place) => {
    try {
      console.log('🔍 Debug - handlePlaceSelect called with:', place);
      
      if (!place) {
        toast.error('Invalid place data: null or undefined');
        return;
      }
      
      if (typeof place !== 'object') {
        console.error('Invalid place data type:', typeof place);
        toast.error('Invalid place data format');
        return;
      }
      
      if (typeof place.lat !== 'number' || typeof place.lng !== 'number') {
        console.error('Invalid place coordinates:', { lat: place.lat, lng: place.lng, types: { lat: typeof place.lat, lng: typeof place.lng } });
        toast.error('Invalid coordinates in place data');
        return;
      }
      
      const lat = place.lat;
      const lng = place.lng;
      
      // Validate coordinates
      if (isNaN(lat) || isNaN(lng)) {
        console.error('NaN coordinates in place:', { lat, lng });
        toast.error('Invalid coordinates: NaN values');
        return;
      }
      
      if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        console.error('Coordinates out of range:', { lat, lng });
        toast.error('Coordinates out of valid range');
        return;
      }
      
      const searchLocation = [lat, lng];
      
      console.log('🔍 Debug - setting search location:', searchLocation);
      
      // Update state safely
      setSearchLocationMarker(searchLocation);
      setMapCenter([...searchLocation]); // Create new array
      setMapZoom(16);
      setMapSearchQuery('');
      setMapSearchResults([]);
      
      // Safe map view update
      setTimeout(() => {
        try {
          if (mapRef.current && typeof mapRef.current.setView === 'function') {
            mapRef.current.setView(searchLocation, 16);
            console.log('🔍 Debug - map view updated successfully');
          } else {
            console.warn('Map reference not available or setView not a function');
          }
        } catch (mapError) {
          console.warn('Map view update failed:', mapError);
          // Don't show error to user as this is not critical
        }
      }, 100);
      
      const placeName = place.name || 'Selected location';
      toast.success(`🔍 Search location: ${placeName}`);
      toast.info('Click "Use This Location" to set coordinates');
      
    } catch (error) {
      console.error('Error in handlePlaceSelect:', error);
      console.error('Error stack:', error.stack);
      toast.error('Failed to select location. Please try again.');
      
      // Reset state on error
      try {
        setSearchLocationMarker(null);
        setMapSearchResults([]);
      } catch (resetError) {
        console.error('Failed to reset state after error:', resetError);
      }
    }
  };

  // Use searched location
  const useSearchedLocation = () => {
    try {
      console.log('🔍 Agent Specific Debug - useSearchedLocation called:', {
        searchLocationMarker,
        isArray: Array.isArray(searchLocationMarker),
        length: searchLocationMarker?.length,
        parkingArea,
        mode,
        userAgent: navigator.userAgent,
        timestamp: new Date().toISOString()
      });
      
      if (!searchLocationMarker) {
        console.error('❌ Agent Debug - No search location marker');
        toast.error('No search location selected');
        return;
      }
      
      if (!Array.isArray(searchLocationMarker) || searchLocationMarker.length < 2) {
        console.error('❌ Agent Debug - Invalid searchLocationMarker format:', {
          marker: searchLocationMarker, 
          isArray: Array.isArray(searchLocationMarker),
          length: searchLocationMarker?.length
        });
        toast.error('Invalid search location data');
        return;
      }
      
      const [lat, lng] = searchLocationMarker;
      
      console.log('🔍 Agent Debug - extracted coordinates:', { 
        lat, 
        lng, 
        types: { lat: typeof lat, lng: typeof lng },
        originalMarker: searchLocationMarker
      });
      
      // Enhanced validation with more robust checks
      if (lat === null || lat === undefined || lng === null || lng === undefined) {
        console.error('❌ Agent Debug - Null or undefined coordinates:', { lat, lng });
        toast.error('Invalid coordinates: null or undefined values');
        return;
      }
      
      if (typeof lat !== 'number' || typeof lng !== 'number') {
        console.error('❌ Agent Debug - Non-numeric coordinates:', { 
          lat, 
          lng, 
          types: { lat: typeof lat, lng: typeof lng } 
        });
        toast.error('Invalid coordinates: non-numeric values');
        return;
      }
      
      if (isNaN(lat) || isNaN(lng)) {
        console.error('❌ Agent Debug - NaN coordinates:', { lat, lng });
        toast.error('Invalid coordinates: NaN values');
        return;
      }
      
      if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        console.error('❌ Agent Debug - Out of range coordinates:', { lat, lng });
        toast.error('Coordinates out of valid range');
        return;
      }
      
      console.log('✅ Agent Debug - Validation passed, updating state...');
      
      // Safely update state with additional error handling
      const newCoordinates = {
        latitude: lat.toFixed(7),
        longitude: lng.toFixed(7)
      };
      
      console.log('🔍 Agent Debug - setting coordinates:', newCoordinates);
      
      // Update state in a controlled manner with error boundaries
      try {
        setCoordinates(newCoordinates);
        console.log('✅ Agent Debug - Coordinates state updated successfully');
      } catch (coordError) {
        console.error('❌ Agent Debug - Error setting coordinates state:', coordError);
        toast.error('Failed to update coordinates state');
        return;
      }
      
      try {
        setMarkerPosition([...searchLocationMarker]); // Create new array to avoid reference issues
        console.log('✅ Agent Debug - Marker position updated successfully');
      } catch (markerError) {
        console.error('❌ Agent Debug - Error setting marker position:', markerError);
        // Continue as this is not critical
      }
      
      try {
        setSearchLocationMarker(null);
        console.log('✅ Agent Debug - Search location marker cleared successfully');
      } catch (clearError) {
        console.error('❌ Agent Debug - Error clearing search marker:', clearError);
        // Continue as this is not critical
      }
      
      console.log('✅ Agent Debug - useSearchedLocation completed successfully');
      toast.success('✅ Coordinates set from search location! Click Save to apply.');
      
    } catch (error) {
      console.error('❌ Agent Debug - Critical error in useSearchedLocation:', {
        error,
        stack: error.stack,
        message: error.message,
        name: error.name,
        searchLocationMarker,
        parkingArea,
        mode
      });
      toast.error('Failed to use searched location. Please try again.');
      
      // Reset state on error to prevent corruption
      try {
        setSearchLocationMarker(null);
        console.log('✅ Agent Debug - Search marker reset after error');
      } catch (resetError) {
        console.error('❌ Agent Debug - Failed to reset search location marker:', resetError);
      }
    }
  };

  // Remove auto-search - search only when Find button is clicked

  // Clear coordinates
  const clearCoordinates = () => {
    setCoordinates({ latitude: '', longitude: '' });
    setMarkerPosition(null);
    setSearchLocationMarker(null);
    setMapCenter([9.0192, 38.7525]);
    setMapZoom(13);
  };

  // Save coordinates
  const handleSave = async () => {
    if (!coordinates.latitude || !coordinates.longitude) {
      toast.error('Please set both latitude and longitude coordinates');
      return;
    }

    const lat = parseFloat(coordinates.latitude);
    const lng = parseFloat(coordinates.longitude);

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      toast.error('Please enter valid coordinates');
      return;
    }

    setLoading(true);
    try {
      console.log('📍 Saving coordinates:', { latitude: lat.toFixed(7), longitude: lng.toFixed(7) });
      await onSave({
        latitude: lat.toFixed(7),
        longitude: lng.toFixed(7)
      });
      // Note: onSave callback will handle the modal closing and success message
    } catch (error) {
      console.error('Error saving coordinates:', error);
      toast.error('Failed to save coordinates. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Simple close handler
  const handleClose = () => {
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="coordinate-editor-overlay">
      <div className="coordinate-editor-modal">
        <div className="coordinate-editor-header">
          <h3>
            {mode === 'add' ? '📍 Add Coordinates' : '📍 Update Coordinates'}
          </h3>
          <p className="coordinate-editor-subtitle">
            {parkingArea?.location_name && `For: ${parkingArea.location_name}`}
          </p>
          <button 
            className="coordinate-editor-close" 
            onClick={handleClose}
            disabled={loading}
          >
            ×
          </button>
        </div>

        <div className="coordinate-editor-content">
          {/* Controls */}
          <div className="coordinate-editor-controls">
            <button
              type="button"
              className="coordinate-btn coordinate-btn-primary"
              onClick={getCurrentLocation}
              disabled={loading}
            >
              📍 Use My Location
            </button>
            
            {(coordinates.latitude || coordinates.longitude) && (
              <button
                type="button"
                className="coordinate-btn coordinate-btn-danger"
                onClick={clearCoordinates}
                disabled={loading}
              >
                🗑️ Clear
              </button>
            )}
          </div>

          {/* Coordinate Inputs */}
          <div className="coordinate-inputs">
            <div className="coordinate-input-row">
              <div className="coordinate-input-col">
                <label>Latitude:</label>
                <input
                  type="number"
                  value={coordinates.latitude}
                  onChange={(e) => handleCoordinateChange('latitude', e.target.value)}
                  placeholder="e.g., 9.0192"
                  step="any"
                  min="-90"
                  max="90"
                  disabled={loading}
                />
              </div>
              <div className="coordinate-input-col">
                <label>Longitude:</label>
                <input
                  type="number"
                  value={coordinates.longitude}
                  onChange={(e) => handleCoordinateChange('longitude', e.target.value)}
                  placeholder="e.g., 38.7525"
                  step="any"
                  min="-180"
                  max="180"
                  disabled={loading}
                />
              </div>
            </div>
            
            {(coordinates.latitude && coordinates.longitude) && (
              <div className="coordinate-display">
                {mode === 'edit' ? 
                  `📍 Current: ${coordinates.latitude}, ${coordinates.longitude}` :
                  `✅ Coordinates: ${coordinates.latitude}, ${coordinates.longitude}`
                }
              </div>
            )}
          </div>

          {/* Map Search */}
          <div className="coordinate-map-search">
            <div className="coordinate-search-input-container">
              <input
                type="text"
                placeholder="Search for a place (e.g., 'Bole Airport', 'Meskel Square')..."
                value={mapSearchQuery}
                onChange={(e) => setMapSearchQuery(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    searchPlaces();
                  }
                }}
                disabled={loading}
              />
              <button
                type="button"
                className="coordinate-btn coordinate-btn-primary coordinate-search-button"
                onClick={searchPlaces}
                disabled={loading || !mapSearchQuery.trim()}
              >
                {isSearchingMap ? '🔍 Searching...' : '🔍 Find'}
              </button>
            </div>
            
            {/* Search Suggestion - Google Maps style */}
            {showSuggestion && searchSuggestion && (
              <div className="coordinate-search-suggestion">
                <div className="coordinate-suggestion-content">
                  <span className="coordinate-suggestion-text">
                    🔍 Showing results for <strong>{searchSuggestion.suggested}</strong>. 
                    <button 
                      className="coordinate-suggestion-link"
                      onClick={handleDismissSuggestion}
                    >
                      Search instead for <em>{searchSuggestion.original}</em>
                    </button>
                  </span>
                  <button 
                    className="coordinate-suggestion-accept"
                    onClick={handleAcceptSuggestion}
                    title="Use suggested search"
                  >
                    ✓
                  </button>
                  <button 
                    className="coordinate-suggestion-dismiss"
                    onClick={handleDismissSuggestion}
                    title="Dismiss suggestion"
                  >
                    ×
                  </button>
                </div>
              </div>
            )}
            
            {/* Search Results with similarity scores */}
            {mapSearchResults.length > 0 && (
              <div className="coordinate-search-results">
                {mapSearchResults.map((place) => (
                  <div
                    key={place.id}
                    className="coordinate-search-result-item"
                    onClick={() => handlePlaceSelect(place)}
                  >
                    <div className="coordinate-search-result-name">
                      📍 {place.name}
                      {place.similarity && (
                        <span className="coordinate-similarity-score">
                          {Math.round(place.similarity * 100)}% match
                        </span>
                      )}
                    </div>
                    <div className="coordinate-search-result-coords">
                      {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            {/* Use searched location button */}
            {searchLocationMarker && (
              <div className="coordinate-search-action">
                <button
                  type="button"
                  className="coordinate-btn coordinate-btn-success"
                  onClick={useSearchedLocation}
                  disabled={loading}
                >
                  ✅ Use This Location
                </button>
              </div>
            )}
          </div>

          {/* Map */}
          <div className="coordinate-map-container">
            <p className="coordinate-map-instructions">
              {mode === 'edit' ? 
                '📍 Blue marker shows current location - Click anywhere to update coordinates' :
                '📌 Click on the map to set coordinates or search for a place above'
              }
            </p>
            
            {/* Map with error boundary */}
            <div style={{ position: 'relative' }}>
              <MapContainer
                center={mapCenter}
                zoom={mapZoom}
                ref={mapRef}
                className="coordinate-map"
                style={{ height: '300px', width: '100%' }}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                />
                <MapClickHandler />
              
                {/* Main coordinate marker - using default marker to avoid icon issues */}
                {markerPosition && (
                  <Marker position={markerPosition}>
                    <Popup>
                      {mode === 'edit' ? 
                        `📍 Current coordinates: ${coordinates.latitude}, ${coordinates.longitude}` :
                        `📍 Selected coordinates: ${coordinates.latitude}, ${coordinates.longitude}`
                      }
                    </Popup>
                  </Marker>
                )}
                
                {/* Search location marker - using default marker */}
                {searchLocationMarker && (
                  <Marker position={searchLocationMarker} />
                )}
              </MapContainer>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="coordinate-editor-actions">
            <button
              type="button"
              className="coordinate-btn coordinate-btn-secondary"
              onClick={handleClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="button"
              className="coordinate-btn coordinate-btn-primary"
              onClick={handleSave}
              disabled={loading || (!coordinates.latitude || !coordinates.longitude)}
            >
              {loading ? 'Saving...' : 'Save Coordinates'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CoordinateEditor;