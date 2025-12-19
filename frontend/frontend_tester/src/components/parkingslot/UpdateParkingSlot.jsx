import { useState, useEffect, useCallback, useRef } from 'react';
import { parkingSlotService } from '../../services/api';
import Select from 'react-select';
import { toast } from 'react-toastify';
import './UpdateParkingSlot.css';

// Add Modal component (you might want to create a separate component file for this)
const Modal = ({ children, onClose }) => {
  return (
    <div className="modal-overlay">
      <div className="modal-container">
        <button className="modal-close" onClick={onClose}>&times;</button>
        {children}
      </div>
    </div>
  );
};

const UpdateParkingSlot = ({ parkingArea, onClose, onSuccess }) => {
  // If parkingArea prop is provided, we're in edit mode for a specific area
  const isEditMode = !!parkingArea;
  
  // Form data for updating - initialize with parkingArea data if in edit mode
  const [formData, setFormData] = useState(() => ({
    id: parkingArea?.id || '',
    agent_id: parkingArea?.agent_id || '',
    agent_email: parkingArea?.agent?.email || '',
    city: parkingArea?.city || '',
    sub_city: parkingArea?.sub_city || '',
    woreda: parkingArea?.woreda || '',
    location_name: parkingArea?.location_name || '',
    status: parkingArea?.status || 'available'
  }));

  // Update form data when parkingArea prop changes
  useEffect(() => {
    if (parkingArea) {
      setFormData({
        id: parkingArea.id,
        agent_id: parkingArea.agent_id || '',
        agent_email: parkingArea.agent?.email || '',
        city: parkingArea.city || '',
        sub_city: parkingArea.sub_city || '',
        woreda: parkingArea.woreda || '',
        location_name: parkingArea.location_name || '',
        status: parkingArea.status || 'available'
      });
    }
  }, [parkingArea]);
  
  // State to track if we're showing the transfer agent field
  const [showTransferField, setShowTransferField] = useState(false);
  
  // State for UI handling
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchError, setSearchError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [updateCompleted, setUpdateCompleted] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  
  // Search-related states (only used in non-edit mode)
  const [searchParams, setSearchParams] = useState({ agent_email: '' });
  const [areaSearchTerm, setAreaSearchTerm] = useState('');
  const [parkingSlotData, setParkingSlotData] = useState(null);
  const [agentInfo, setAgentInfo] = useState(null);

  // Filter areas based on search term
  const filteredAreas = parkingSlotData?.filter(area => 
    area.city?.toLowerCase().includes(areaSearchTerm.toLowerCase()) ||
    area.sub_city?.toLowerCase().includes(areaSearchTerm.toLowerCase()) ||
    area.woreda?.toLowerCase().includes(areaSearchTerm.toLowerCase()) ||
    area.location_name?.toLowerCase().includes(areaSearchTerm.toLowerCase())
  ) || [];

  // Handle search parameter changes
  const handleSearchParamChange = (e) => {
    const { name, value } = e.target;
    setSearchParams(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Handle form input changes for updating
  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Handle search submission
  const handleSearch = async (e) => {
    e.preventDefault();
    setSearchLoading(true);
    setSearchError(null);
    setParkingSlotData(null);
    setAgentInfo(null);
    setUpdateCompleted(false);

    try {
      const response = await parkingSlotService.getAgentParkingSlots(searchParams.agent_email);
      if (response.data && response.data.parking_slots && response.data.parking_slots.length > 0) {
        setParkingSlotData(response.data.parking_slots);
        if (response.data.agent) {
          setAgentInfo(response.data.agent);
        }
      } else {
        const errorMessage = response.data?.message || 'No parking slots found for this agent';
        setSearchError(errorMessage);
        toast.warning(errorMessage);
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Error searching for parking slots';
      setSearchError(errorMessage);
      toast.error(errorMessage);
      console.error('Search error:', err);
    } finally {
      setSearchLoading(false);
    }
  };

  // Select parking slot for updating
  const handleAreaSelect = (slot) => {
    setFormData({
      id: slot.id,
      agent_id: slot.agent_id,
      agent_email: slot.agent ? slot.agent.email : (agentInfo ? agentInfo.email : ''),
      city: slot.city || '',
      sub_city: slot.sub_city || '',
      woreda: slot.woreda || '',
      location_name: slot.location_name || '',
      status: slot.status || 'available'
    });
    setShowUpdateModal(true);
    setError(null);
    setSuccess(null);
  };

  // State for agent search
  const [agents, setAgents] = useState([]);
  const [isLoadingAgents, setIsLoadingAgents] = useState(false);
  const [emailValidationError, setEmailValidationError] = useState(null);
  const debounceTimeout = useRef(null);

  // Format agent data for react-select
  const formatAgentData = (agent) => ({
    value: agent.email,
    label: agent.email,
    id: agent.id,
    ...agent
  });

  // Search for agents with debounce - optimized to prevent duplicate calls
  const searchAgents = useCallback(async (searchTerm) => {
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
  }, []);

  // Handle search input change with debounce - optimized
  const handleSearchInputChange = useCallback((inputValue, { action }) => {
    if (action === 'input-change') {
      // Clear previous timeout
      if (debounceTimeout.current) {
        clearTimeout(debounceTimeout.current);
      }

      // Set a new timeout
      debounceTimeout.current = setTimeout(() => {
        if (inputValue && inputValue.length >= 2) {
          searchAgents(inputValue);
        } else if (!inputValue && agents.length > 0) {
          // Only reset if we have agents loaded to prevent unnecessary state updates
          searchAgents('');
        }
      }, 300);
    }
  }, [searchAgents, agents.length]);

  // Handle agent selection
  const handleAgentChange = (selectedOption) => {
    if (selectedOption) {
      setFormData(prev => ({
        ...prev,
        agent_email: selectedOption.value,
        agent_id: selectedOption.id
      }));
      setEmailValidationError(null);
    } else {
      setFormData(prev => ({
        ...prev,
        agent_email: '',
        agent_id: ''
      }));
    }
  };

  // Load initial agents when component mounts - optimized to prevent double loading
  useEffect(() => {
    let isMounted = true;
    
    const loadInitialAgents = async () => {
      try {
        const response = await parkingSlotService.searchAgents({ query: '' });
        if (isMounted) {
          const formattedAgents = response.data.map(formatAgentData);
          setAgents(formattedAgents);
        }
      } catch (error) {
        if (isMounted) {
          console.error('Error loading initial agents:', error);
        }
      }
    };

    // Only load if agents array is empty to prevent double loading
    if (agents.length === 0) {
      loadInitialAgents();
    }

    // Cleanup function
    return () => {
      isMounted = false;
      if (debounceTimeout.current) {
        clearTimeout(debounceTimeout.current);
      }
    };
  }, []); // Remove agents dependency to prevent re-runs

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

  // Handle update submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      // Debug: Log the parking area data
      console.log('Parking area data:', parkingArea);
      console.log('Form data:', formData);
      
      // Try to get current agent email from multiple sources
      let currentAgentEmail = parkingArea?.agent?.email || formData.agent_email;
      
      // If still no agent email, check if we're transferring to a new agent
      if (!currentAgentEmail && formData.agent_email) {
        currentAgentEmail = formData.agent_email;
      }
      
      if (!currentAgentEmail) {
        const errorMessage = 'Could not find current agent information. Please ensure the parking area has an assigned agent or select a new agent.';
        setError(errorMessage);
        toast.error(errorMessage);
        throw new Error(errorMessage);
      }
      
      // Validate the form data
      if (!formData.city || !formData.sub_city || !formData.woreda || !formData.location_name) {
        const errorMessage = 'Please fill in all required fields (City, Sub-City, Woreda, Location Name)';
        setError(errorMessage);
        toast.error(errorMessage);
        throw new Error(errorMessage);
      }

      // Prepare data for update
      const updateData = {
        parking_slot_id: formData.id,
        city: formData.city,
        sub_city: formData.sub_city,
        woreda: formData.woreda,
        location_name: formData.location_name,
        status: formData.status,
        agent_email: currentAgentEmail
      };

      // Check if we're transferring to a new agent
      if (formData.agent_email && formData.agent_email !== currentAgentEmail) {
        // Validate the new agent's email
        const isValidEmail = await validateAgentEmail(formData.agent_email);
        if (!isValidEmail) {
          toast.error('Please select a valid agent for transfer');
          setLoading(false);
          return;
        }
        
        // Add the new agent's email to the update data
        updateData.new_agent_email = formData.agent_email;
      }

      // Make the API call to update the parking slot
      const response = await parkingSlotService.updateParkingSlot(formData.id, updateData);
      
      if (response.data) {
        let successMessage;
        if (response.data.agent_changed) {
          successMessage = `Parking area updated and transferred to new agent (${formData.agent_email}) successfully!`;
        } else {
          successMessage = 'Parking area updated successfully!';
        }
        
        setSuccess(successMessage);
        toast.success(successMessage);
        
        // Call onSuccess callback with updated area data
        if (onSuccess) {
          // Properly reconstruct the updated area with agent data
          const updatedArea = {
            ...response.data.parking_slot,
            agent: response.data.agent || null  // Include the agent data from the separate field
          };
          onSuccess(null, updatedArea);
        }
        
        // Close the modal after a short delay
        setTimeout(() => {
          if (onClose) onClose();
        }, 2000);
      }
    } catch (err) {
      // Handle different types of errors
      let errorMessage = 'Error updating parking area';
      
      if (err.response) {
        // Server responded with an error status code
        errorMessage = err.response.data?.message || err.response.statusText || errorMessage;
        
        // Handle specific error cases
        if (err.response.status === 400) {
          errorMessage = 'Invalid data provided. Please check your inputs.';
        } else if (err.response.status === 401) {
          errorMessage = 'You are not authorized to perform this action.';
        } else if (err.response.status === 404) {
          errorMessage = 'Parking area not found. It may have been deleted.';
        } else if (err.response.status >= 500) {
          errorMessage = 'A server error occurred. Please try again later.';
        }
      } else if (err.request) {
        // Request was made but no response was received
        errorMessage = 'Unable to connect to the server. Please check your internet connection.';
      } else {
        // Something happened in setting up the request
        errorMessage = err.message || errorMessage;
      }
      
      setError(errorMessage);
      toast.error(errorMessage);
      console.error('Update error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Handle modal close
  const handleCloseModal = () => {
    setShowUpdateModal(false);
  };

  // Render the update form
  const renderUpdateForm = () => (
    <form onSubmit={handleSubmit} className="update-form">
     <div className="form-group">
          <label>Agent Email:</label>
          <Select
            value={agents.find(agent => agent.value === formData.agent_email) || null}
            onChange={(selectedOption) => {
              if (selectedOption) {
                setFormData(prev => ({
                  ...prev,
                  agent_email: selectedOption.value,
                  agent_id: selectedOption.id || ''
                }));
                setEmailValidationError(null);
              } else {
                setFormData(prev => ({
                  ...prev,
                  agent_email: '',
                  agent_id: ''
                }));
              }
            }}
            onInputChange={handleSearchInputChange}
            onMenuOpen={() => {
              // Load initial agents when the dropdown is opened if empty
              if (agents.length === 0) {
                searchAgents('');
              }
            }}
            onFocus={() => {
              // Load agents when input is focused and empty - but don't reload if already loaded
              if (!formData.agent_email && agents.length === 0) {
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
            <div className="invalid-feedback d-block">
              {emailValidationError}
            </div>
          )}
          {!emailValidationError && formData.agent_email && !isLoadingAgents && (
            <div className="valid-feedback d-block">Agent selected</div>
          )}
        </div>
      
      <div className="form-row">
        <div className="form-group">
          <label>City: <span className="required">*</span></label>
          <input
            type="text"
            name="city"
            value={formData.city}
            onChange={handleFormChange}
            required
            className={`form-control ${!formData.city ? 'is-invalid' : ''}`}
            placeholder="Enter city name"
          />
          {!formData.city && <div className="invalid-feedback">City is required</div>}
        </div>
        
        <div className="form-group">
          <label>Sub-City: <span className="required">*</span></label>
          <input
            type="text"
            name="sub_city"
            value={formData.sub_city}
            onChange={handleFormChange}
            required
            className={`form-control ${!formData.sub_city ? 'is-invalid' : ''}`}
            placeholder="Enter sub-city name"
          />
          {!formData.sub_city && <div className="invalid-feedback">Sub-City is required</div>}
        </div>
      </div>
      
      <div className="form-row">
        <div className="form-group">
          <label>Woreda:</label>
          <input
            type="text"
            name="woreda"
            value={formData.woreda}
            onChange={handleFormChange}
            required
            className="form-control"
          />
        </div>
        
         <div className="form-group">
        <label>Location Name:</label>
        <input
          type="text"
          name="location_name"
          value={formData.location_name}
          onChange={handleFormChange}
          required
          className="form-control"
        />
      </div>
      </div>
      
      <div className="form-group">
        <label>Status:</label>
        <select
          name="status"
          value={formData.status}
          onChange={handleFormChange}
          className="form-control"
          required
        >
          <option value="available">Available</option>
          <option value="unavailable">Unavailable</option>
        </select>
      </div>


      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="form-actions">
        <button 
          type="button" 
          className="btn btn-secondary" 
          onClick={isEditMode ? onClose : handleCloseModal}
          disabled={loading}
        >
          Cancel
        </button>
        <button 
          type="submit" 
          className="btn btn-primary" 
          disabled={loading}
        >
          {loading ? 'Updating...' : 'Update'}
        </button>
      </div>
    </form>
  );

  // Render the search form (only shown in non-edit mode)
  const renderSearchForm = () => (
    <>
      <form onSubmit={handleSearch} className="search-form">
        <div className="form-group">
          <label htmlFor="agent_email">Agent Email:</label>
          <input
            type="email"
            id="agent_email"
            name="agent_email"
            value={searchParams.agent_email}
            onChange={handleSearchParamChange}
            required
            disabled={searchLoading}
            className="form-control"
          />
        </div>
        <button 
          type="submit" 
          disabled={searchLoading}
          className="btn btn-primary"
        >
          {searchLoading ? 'Searching...' : 'Search'}
        </button>
      </form>
      
      {searchError && <div className="alert alert-danger">{searchError}</div>}
    </>
  );

  return (
    <div className="update-parking-slot">
      <h2>{isEditMode ? 'Edit Parking Area' : 'Update Parking Slot'}</h2>
      
      {isEditMode ? renderUpdateForm() : renderSearchForm()}
      
      {/* Search Results */}
      {!isEditMode && parkingSlotData && parkingSlotData.length > 0 && (
        <div className="search-results-section">
          <h3>Search Results</h3>
          <div className="search-filter-section">
            <input
              type="text"
              placeholder="Search by city, sub city, woreda, or location name..."
              value={areaSearchTerm}
              onChange={(e) => setAreaSearchTerm(e.target.value)}
              className="search-filter-input form-control"
            />
          </div>
          <h3>Select the area to update</h3>
          <div className="parking-slot-table">
            <table className="table">
              <thead>
                <tr>
                  <th>Agent</th>
                  <th>City</th>
                  <th>Sub City</th>
                  <th>Woreda</th>
                  <th>Location Name</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredAreas.map(slot => (
                  <tr 
                    key={slot.id} 
                    className={formData.id === slot.id ? 'selected' : ''}
                    onClick={() => handleAreaSelect(slot)}
                  >
                    <td>{slot.agent ? slot.agent.name + (slot.agent.email ? ` (${slot.agent.email})` : '') : (agentInfo ? agentInfo.name : `ID: ${slot.agent_id}`)}</td>
                    <td>{slot.city}</td>
                    <td>{slot.sub_city}</td>
                    <td>{slot.woreda}</td>
                    <td>{slot.location_name}</td>
                    <td className={`status-${slot.status}`}>
                      <span className={`badge ${slot.status === 'available' ? 'badge-success' : 'badge-danger'}`}>
                        {slot.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Update Modal - Using the main form rendering */}
      {showUpdateModal && (
        <Modal onClose={handleCloseModal}>
          <div className="update-modal-content">
            <h3>Update Parking Area</h3>
            {renderUpdateForm()}
          </div>
        </Modal>
      )}
    </div>
  );
};

export default UpdateParkingSlot;