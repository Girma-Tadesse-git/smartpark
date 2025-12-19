import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { parkingSlotService, slotService } from '../../services/api';
import AgentAreaRow from './AgentAreaRow';
import './AgentParkingSlots.css';

const AgentParkingSlots = () => {
  // State management
  const [agentEmail, setAgentEmail] = useState('');
  const [agentInfo, setAgentInfo] = useState(null);
  const [parkingAreas, setParkingAreas] = useState([]);
  const [filteredAreas, setFilteredAreas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedAreas, setExpandedAreas] = useState(new Set());
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [areasPerPage] = useState(4);
  const [totalPages, setTotalPages] = useState(0);

  // Search state
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchResults, setShowSearchResults] = useState(false);

  // Calculate pagination
  useEffect(() => {
    const areas = showSearchResults ? searchResults : filteredAreas;
    setTotalPages(Math.ceil(areas.length / areasPerPage));
  }, [filteredAreas, searchResults, showSearchResults, areasPerPage]);

  // Get current page areas
  const getCurrentPageAreas = () => {
    const areas = showSearchResults ? searchResults : filteredAreas;
    const startIndex = (currentPage - 1) * areasPerPage;
    const endIndex = startIndex + areasPerPage;
    return areas.slice(startIndex, endIndex);
  };

  // Handle agent search
  const handleAgentSearch = async (e) => {
    e.preventDefault();
    if (!agentEmail.trim()) {
      setError('Please enter an agent email');
      return;
    }

    setLoading(true);
    setError('');
    setAgentInfo(null);
    setParkingAreas([]);
    setFilteredAreas([]);
    setSearchResults([]);
    setShowSearchResults(false);
    setCurrentPage(1);
    setExpandedAreas(new Set());

    try {
      toast.info('Loading agent parking areas...', {
        position: "top-right",
        autoClose: 2000,
      });

      const response = await parkingSlotService.getAgentParkingSlots(agentEmail);
      
      if (response.data && response.data.agent) {
        setAgentInfo(response.data.agent);
        
        if (response.data.parking_slots && response.data.parking_slots.length > 0) {
          setParkingAreas(response.data.parking_slots);
          setFilteredAreas(response.data.parking_slots);
          
          toast.success(`Found ${response.data.parking_slots.length} parking areas for agent`, {
            position: "top-right",
            autoClose: 3000,
          });
        } else {
          setParkingAreas([]);
          setFilteredAreas([]);
          toast.info('No parking areas found for this agent', {
            position: "top-right",
            autoClose: 3000,
          });
        }
      } else {
        setError('Agent not found or no data available');
      }
    } catch (error) {
      console.error('Error fetching agent parking slots:', error);
      const errorMessage = error.response?.data?.message || 'Failed to fetch agent parking areas';
      setError(errorMessage);
      toast.error(errorMessage, {
        position: "top-right",
        autoClose: 4000,
      });
    } finally {
      setLoading(false);
    }
  };

  // Handle backend search
  const handleBackendSearch = async () => {
    if (!agentEmail.trim()) {
      toast.error('Please enter agent email first');
      return;
    }

    if (!searchQuery.trim()) {
      toast.error('Please enter a search query');
      return;
    }

    setIsSearching(true);
    try {
      toast.info('Searching parking areas...', {
        position: "top-right",
        autoClose: 2000,
      });

      const response = await slotService.searchAgentParkingAreas(agentEmail, searchQuery);
      
      if (response.data && response.data.parking_slots) {
        setSearchResults(response.data.parking_slots);
        setShowSearchResults(true);
        setCurrentPage(1);
        
        toast.success(`Found ${response.data.parking_slots.length} matching areas`, {
          position: "top-right",
          autoClose: 3000,
        });
      } else {
        setSearchResults([]);
        setShowSearchResults(true);
        toast.info('No matching areas found', {
          position: "top-right",
          autoClose: 3000,
        });
      }
    } catch (error) {
      console.error('Error searching areas:', error);
      const errorMessage = error.response?.data?.message || 'Search failed';
      toast.error(errorMessage, {
        position: "top-right",
        autoClose: 4000,
      });
    } finally {
      setIsSearching(false);
    }
  };

  // Clear search
  const handleClearSearch = () => {
    setSearchQuery('');
    setSearchResults([]);
    setShowSearchResults(false);
    setCurrentPage(1);
    toast.info('Search cleared', {
      position: "top-right",
      autoClose: 2000,
    });
  };

  // Handle area expansion
  const handleToggleExpand = (areaId) => {
    const newExpanded = new Set(expandedAreas);
    if (newExpanded.has(areaId)) {
      newExpanded.delete(areaId);
    } else {
      newExpanded.add(areaId);
    }
    setExpandedAreas(newExpanded);
  };

  // Handle slot update
  const handleSlotUpdate = (slotId, newStatus) => {
    // This is handled by the AgentAreaRow component
    // We could add additional logic here if needed
    console.log(`Slot ${slotId} updated to ${newStatus}`);
  };

  // Handle area coordinate update
  const handleAreaUpdate = (updatedArea) => {
    // Update area in both main areas and search results
    setParkingAreas(prevAreas => 
      prevAreas.map(area => area.id === updatedArea.id ? updatedArea : area)
    );
    setFilteredAreas(prevAreas => 
      prevAreas.map(area => area.id === updatedArea.id ? updatedArea : area)
    );
    setSearchResults(prevResults => 
      prevResults.map(area => area.id === updatedArea.id ? updatedArea : area)
    );
  };

  // Pagination handlers
  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const handlePageClick = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  // Generate page numbers for pagination
  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    
    return pages;
  };

  return (
    <div className="agent-parking-slots">
      {/* Header */}
      <div className="agent-header">
        <div className="agent-title-section">
          <h1 className="agent-main-title">
            <i className="fas fa-user-tie agent-title-icon"></i>
            Agent Parking Management
          </h1>
          <p className="agent-subtitle">
            Manage parking areas and slots assigned to agents
          </p>
        </div>
      </div>

      {/* Agent Search Section */}
      <div className="agent-search-section">
        <form onSubmit={handleAgentSearch} className="agent-search-form">
          <div className="agent-form-group">
            <label className="agent-form-label">
              <i className="fas fa-envelope agent-label-icon"></i>
              Agent Email Address
            </label>
            <div className="agent-input-group">
              <input
                type="email"
                value={agentEmail}
                onChange={(e) => setAgentEmail(e.target.value)}
                placeholder="Enter agent email address..."
                className="agent-email-input"
                required
              />
              <button 
                type="submit" 
                disabled={loading}
                className="agent-search-btn"
              >
                {loading ? (
                  <>
                    <i className="fas fa-spinner fa-spin"></i>
                    Loading...
                  </>
                ) : (
                  <>
                    <i className="fas fa-search"></i>
                    Search Agent
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Agent Info */}
        {agentInfo && (
          <div className="agent-info-card">
            <div className="agent-info-header">
              <i className="fas fa-user-check agent-info-icon"></i>
              <h3>Agent Information</h3>
            </div>
            <div className="agent-info-details">
              <div className="agent-info-item">
                <span className="agent-info-label">Name:</span>
                <span className="agent-info-value">{agentInfo.name}</span>
              </div>
              <div className="agent-info-item">
                <span className="agent-info-label">Email:</span>
                <span className="agent-info-value">{agentInfo.email}</span>
              </div>
              <div className="agent-info-item">
                <span className="agent-info-label">Role:</span>
                <span className="agent-info-value">{agentInfo.role}</span>
              </div>
              <div className="agent-info-item">
                <span className="agent-info-label">Status:</span>
                <span className={`agent-status-badge ${agentInfo.status}`}>
                  {agentInfo.status}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="agent-error-message">
            <i className="fas fa-exclamation-triangle"></i>
            {error}
          </div>
        )}
      </div>

      {/* Search Filter Section */}
      {agentInfo && (
        <div className="agent-filter-section">
          <div className="agent-search-areas">
            <div className="agent-search-input-group">
              <i className="fas fa-search agent-search-icon"></i>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by location, city, sub-city, or woreda..."
                className="agent-area-search-input"
                onKeyPress={(e) => e.key === 'Enter' && handleBackendSearch()}
              />
            </div>
            <button 
              onClick={handleBackendSearch}
              disabled={isSearching || !searchQuery.trim()}
              className="agent-backend-search-btn"
            >
              {isSearching ? (
                <>
                  <i className="fas fa-spinner fa-spin"></i>
                  Searching...
                </>
              ) : (
                <>
                  <i className="fas fa-search"></i>
                  Search Areas
                </>
              )}
            </button>
          </div>

          <div className="agent-results-info">
            <div className="agent-results-count">
              {showSearchResults ? (
                <>
                  <i className="fas fa-search"></i>
                  Search Results: {searchResults.length} areas found
                  <button 
                    onClick={handleClearSearch}
                    className="agent-clear-search-btn"
                    style={{ marginLeft: '10px', padding: '4px 8px', fontSize: '0.8rem' }}
                  >
                    <i className="fas fa-times"></i>
                    Clear
                  </button>
                </>
              ) : (
                <>
                  <i className="fas fa-list"></i>
                  Total Areas: {filteredAreas.length}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="agent-loading-container">
          <div className="agent-loading-spinner"></div>
          <p>Loading agent parking areas...</p>
        </div>
      )}

      {/* Areas Container */}
      {!loading && agentInfo && (
        <div className="agent-areas-container">
          <div className="agent-areas-list">
            {getCurrentPageAreas().length > 0 ? (
              getCurrentPageAreas().map((area) => (
                <AgentAreaRow
                  key={area.id}
                  area={area}
                  agentEmail={agentEmail}
                  isExpanded={expandedAreas.has(area.id)}
                  onToggleExpand={handleToggleExpand}
                  onSlotUpdate={handleSlotUpdate}
                  onAreaUpdate={handleAreaUpdate}
                />
              ))
            ) : (
              <div className="agent-no-results">
                <div className="agent-no-results-icon">
                  <i className="fas fa-search"></i>
                </div>
                <h3>No Areas Found</h3>
                <p>
                  {showSearchResults 
                    ? `No parking areas match your search for "${searchQuery}"`
                    : 'This agent has no parking areas assigned'
                  }
                </p>
                {showSearchResults && (
                  <button 
                    onClick={handleClearSearch}
                    className="agent-clear-search-btn"
                  >
                    <i className="fas fa-times"></i>
                    Clear Search
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="agent-pagination">
              <button 
                onClick={handlePreviousPage}
                disabled={currentPage === 1}
                className="agent-pagination-btn"
              >
                <i className="fas fa-chevron-left"></i>
                Previous
              </button>

              <div className="agent-pagination-info">
                <div className="agent-page-numbers">
                  {getPageNumbers().map(pageNumber => (
                    <button
                      key={pageNumber}
                      onClick={() => handlePageClick(pageNumber)}
                      className={`agent-page-btn ${currentPage === pageNumber ? 'active' : ''}`}
                    >
                      {pageNumber}
                    </button>
                  ))}
                </div>
                <div className="agent-page-info">
                  Page {currentPage} of {totalPages} 
                  ({showSearchResults ? searchResults.length : filteredAreas.length} total areas)
                </div>
              </div>

              <button 
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                className="agent-pagination-btn"
              >
                Next
                <i className="fas fa-chevron-right"></i>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AgentParkingSlots;