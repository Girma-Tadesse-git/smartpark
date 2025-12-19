import { useState, useEffect } from 'react';
import { parkingSlotService } from '../../services/api';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import RegisterSlots from './RegisterSlot';
import Modal from '../Modal';
import ImageCard from './ImageCard';
import CoordinateEditor from '../parkingslot/CoordinateEditor';
import ErrorBoundary from '../common/ErrorBoundary';
import './AgentSlots.css';
import './IndividualSlots.css';

function AgentSlots() {
  const [parkingAreas, setParkingAreas] = useState([]);
  const [selectedAreaIndex, setSelectedAreaIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [parkingSlots, setParkingSlots] = useState([]);
  const [selectedParkingSlotId, setSelectedParkingSlotId] = useState(null);
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Modal state for RegisterSlots
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [selectedParkingArea, setSelectedParkingArea] = useState(null);

  // Image management state
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageAction, setImageAction] = useState(''); // 'view', 'add', 'update'
  const [selectedImageArea, setSelectedImageArea] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [currentImage, setCurrentImage] = useState(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageDetails, setImageDetails] = useState(null);
  const [parkingSlotImages, setParkingSlotImages] = useState({});

  // Coordinate editor state
  const [showCoordinateEditor, setShowCoordinateEditor] = useState(false);
  const [selectedCoordinateArea, setSelectedCoordinateArea] = useState(null);
  const [coordinateLoading, setCoordinateLoading] = useState(false);

  const openRegisterModal = (parkingArea) => {
    setSelectedParkingArea(parkingArea);
    setShowRegisterModal(true);
  };
  
  const closeRegisterModal = () => {
    setSelectedParkingArea(null);
    setShowRegisterModal(false);
  };

  // Image management functions
  const openImageModal = (parkingArea, action) => {
    setSelectedImageArea(parkingArea);
    setImageAction(action);
    setShowImageModal(true);
    setImageFile(null);
    setImagePreview(null);
    setCurrentImage(null);
    
    // If viewing, fetch the current image
    if (action === 'view') {
      fetchCurrentImage(parkingArea.id);
    }
  };

  const closeImageModal = () => {
    setShowImageModal(false);
    setSelectedImageArea(null);
    setImageAction('');
    setImageFile(null);
    setImagePreview(null);
    setCurrentImage(null);
  };

  const fetchCurrentImage = async (parkingSlotId) => {
    try {
      setImageLoading(true);
      const UserEmail = localStorage.getItem('UserEmail');
      const response = await parkingSlotService.viewParkingSlotImage(parkingSlotId, UserEmail);
      
      if (response.data && response.data.image_url) {
        setCurrentImage(response.data.image_url);
        // Extract image details
        const img = new Image();
        img.onload = () => {
          setImageDetails({
            name: response.data.image_name || 'parking_area_image.jpg',
            dimensions: `${img.width} x ${img.height}`,
            size: response.data.image_size || 'Unknown',
            type: response.data.image_type || 'image/jpeg',
            url: response.data.image_url
          });
        };
        img.src = response.data.image_url;
      } else {
        setCurrentImage(null);
        setImageDetails(null);
        showNotification('No image found for this parking area', 'info');
      }
    } catch (err) {
      console.error('Error fetching image:', err);
      setCurrentImage(null);
      setImageDetails(null);
      showNotification('Failed to load image: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setImageLoading(false);
    }
  };

  // Check if parking slot has image
  const checkParkingSlotImage = async (parkingSlotId) => {
    try {
      const UserEmail = localStorage.getItem('UserEmail');
      const response = await parkingSlotService.viewParkingSlotImage(parkingSlotId, UserEmail);
      return response.data && response.data.image_url;
    } catch (err) {
      return false;
    }
  };

  // Load images for all parking slots
  const loadParkingSlotImages = async () => {
    const imageStatus = {};
    for (const slot of parkingSlots) {
      const hasImage = await checkParkingSlotImage(slot.id);
      imageStatus[slot.id] = hasImage;
    }
    setParkingSlotImages(imageStatus);
  };

  const handleImageFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Define accepted image formats (matching backend)
      const acceptedFormats = [
        'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 
        'image/bmp', 'image/webp', 'image/avif', 'image/svg+xml',
        'image/tiff', 'image/tif', 'image/x-icon', 'image/vnd.microsoft.icon',
        'image/heic', 'image/heif'
      ];
      
      const acceptedExtensions = ['jpeg', 'jpg', 'png', 'gif', 'bmp', 'webp', 'avif', 'svg', 'tiff', 'tif', 'ico', 'heic', 'heif'];
      
      // Validate file type
      if (!acceptedFormats.includes(file.type) && !file.type.startsWith('image/')) {
        showNotification(
          `Please select a valid image file.\n\nAccepted formats: ${acceptedExtensions.join(', ').toUpperCase()}`, 
          'error'
        );
        return;
      }
      
      // Validate file size (max 10MB to match backend)
      if (file.size > 10 * 1024 * 1024) {
        showNotification('Image size should be less than 10MB', 'error');
        return;
      }

      setImageFile(file);
      
      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImageUpload = async () => {
    if (!imageFile || !selectedImageArea) {
      showNotification('Please select an image file', 'error');
      return;
    }

    try {
      setImageLoading(true);
      const UserEmail = localStorage.getItem('UserEmail');
      
      console.log('🔍 Debug - handleImageUpload called with:', {
        imageAction,
        selectedImageArea: {
          id: selectedImageArea.id,
          location_name: selectedImageArea.location_name,
          agent_id: selectedImageArea.agent_id
        },
        UserEmail,
        imageFile: {
          name: imageFile.name,
          size: imageFile.size,
          type: imageFile.type
        }
      });
      
      let response;
      if (imageAction === 'add') {
        response = await parkingSlotService.addParkingSlotImage(
          selectedImageArea.id,
          UserEmail,
          imageFile
        );
        showNotification('Image added successfully!');
      } else if (imageAction === 'update') {
        response = await parkingSlotService.updateParkingSlotImage(
          selectedImageArea.id,
          UserEmail,
          imageFile
        );
        showNotification('Image updated successfully!');
      }

      // Refresh image status for the updated parking slot
      setParkingSlotImages(prev => ({
        ...prev,
        [selectedImageArea.id]: true
      }));

      closeImageModal();
    } catch (err) {
      console.error('Error uploading image:', err);
      
      // Handle validation errors with detailed messages
      if (err.response?.status === 422 && err.response?.data?.errors) {
        const errors = err.response.data.errors;
        let errorMessage = 'Validation failed:\n';
        
        // Check for image validation errors specifically
        if (errors.image) {
          errors.image.forEach(error => {
            errorMessage += `• ${error}\n`;
          });
        } else {
          // Handle other validation errors
          Object.keys(errors).forEach(field => {
            errors[field].forEach(error => {
              errorMessage += `• ${field}: ${error}\n`;
            });
          });
        }
        
        showNotification(errorMessage, 'error');
      } else {
        // Handle other types of errors
        const errorMessage = err.response?.data?.message || err.message || 'Unknown error occurred';
        showNotification('Failed to upload image: ' + errorMessage, 'error');
      }
    } finally {
      setImageLoading(false);
    }
  };

  const updateSlotStatus = async (slotId, newStatus) => {
    try {
      const UserEmail = localStorage.getItem('UserEmail');
      if (!UserEmail) {
        showNotification('User ID not found. Please login again.', 'error');
        return;
      }

      // Find the slot to get its slot_number
      const targetSlot = slots.find(slot => slot.id === slotId);
      const slotNumber = targetSlot ? targetSlot.slot_number : slotId;

      await parkingSlotService.updateSlotStatus(slotId, UserEmail, newStatus);

      setSlots(prevSlots =>
        prevSlots.map(slot =>
          slot.id === slotId ? { ...slot, status: newStatus } : slot
        )
      );

      showNotification(`Slot ${slotNumber} status updated to ${newStatus} successfully!`);
    } catch (err) {
      showNotification('Failed to update slot status: ' + (err.response?.data?.message || err.message), 'error');
    }
  };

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

  // Coordinate editing handlers
  const handleCoordinateClick = (e, parkingSlot) => {
    e.stopPropagation(); // Prevent row selection
    setSelectedCoordinateArea(parkingSlot);
    setShowCoordinateEditor(true);
  };

  const handleCoordinateEditorClose = () => {
    console.log('🚪 Agent Debug - Closing coordinate editor manually');
    setShowCoordinateEditor(false);
    setSelectedCoordinateArea(null);
  };

  const handleCoordinateSave = async (coordinates) => {
    try {
      console.log('🔍 Agent Debug - handleCoordinateSave called with:', {
        coordinates,
        selectedCoordinateArea,
        userEmail: localStorage.getItem('UserEmail')
      });
      
      const currentUserEmail = localStorage.getItem('UserEmail');
      if (!currentUserEmail) {
        console.error('❌ Agent Debug - No user email found');
        toast.error('User email not found. Please log in again.');
        return;
      }

      setCoordinateLoading(true);
      
      // Prepare the update payload with all required fields plus coordinates
      const updateData = {
        agent_email: currentUserEmail,
        city: selectedCoordinateArea.city,
        sub_city: selectedCoordinateArea.sub_city,
        woreda: selectedCoordinateArea.woreda,
        location_name: selectedCoordinateArea.location_name,
        status: selectedCoordinateArea.status,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude
      };
      
      console.log('🔍 Agent Debug - Sending update data:', updateData);
      
      const response = await parkingSlotService.updateParkingSlot(
        selectedCoordinateArea.id,
        updateData
      );

      console.log('✅ Agent Debug - Update response:', response);

      if (response.data) {
        // Update the parking slot data with new coordinates
        setParkingSlots(prevSlots => 
          prevSlots.map(slot => 
            slot.id === selectedCoordinateArea.id 
              ? { ...slot, latitude: coordinates.latitude, longitude: coordinates.longitude }
              : slot
          )
        );
        
        setShowCoordinateEditor(false);
        toast.success('📍 Coordinates updated successfully!');
      }
    } catch (error) {
      console.error('❌ Agent Debug - Error updating coordinates:', error);
      const errorMessage = error.response?.data?.message || 'Failed to update coordinates. Please try again.';
      toast.error(errorMessage);
    } finally {
      setCoordinateLoading(false);
    }
  };

  useEffect(() => {
    const fetchAgentParkingSlots = async () => {
      try {
        const UserEmail = localStorage.getItem('UserEmail');
        if (!UserEmail) {
          setError('User ID not found. Please login again.');
          setLoading(false);
          return;
        }

        const response = await parkingSlotService.getAgentParkingSlots(UserEmail);

        if (response.data && response.data.parking_slots) {
          setParkingSlots(response.data.parking_slots);
          if (response.data.parking_slots.length > 0) {
            showNotification('Parking Area loaded successfully!');
          } else {
            showNotification('No parking areas found for this agent', 'warning');
          }
        } else {
          setError('Unexpected API response format. Check console for details.');
        }

        setLoading(false);
      } catch (err) {
        setError('Failed to fetch parking slots: ' + (err.response?.data?.message || err.message));
        setLoading(false);
      }
    };

    fetchAgentParkingSlots();
  }, []);

  // Load image status when parking slots are loaded
  useEffect(() => {
    if (parkingSlots.length > 0) {
      loadParkingSlotImages();
    }
  }, [parkingSlots]);

  const handleParkingSlotSelect = async (parkingSlotId) => {
    try {
      setSelectedParkingSlotId(parkingSlotId);
      setLoadingSlots(true);
      setSlots([]);

      const UserEmail = localStorage.getItem('UserEmail');
      if (!UserEmail) {
        showNotification('User not found. Please login again.', 'error');
        setLoadingSlots(false);
        return;
      }

      const response = await parkingSlotService.getAgentSlots(UserEmail, parkingSlotId);
      if (response.data && response.data.slots) {
        setSlots(response.data.slots);
        if (response.data.slots.length > 0) {
          showNotification('Slots loaded successfully!');
        } else {
          showNotification('No slots found for this parking Area', 'warning');
        }
      } else {
        showNotification('Failed to load slots: Unexpected response format', 'error');
      }

      setLoadingSlots(false);
    } catch (err) {
      showNotification('Failed to fetch slots: ' + (err.response?.data?.message || err.message), 'error');
      setLoadingSlots(false);
    }
  };

  const filteredParkingSlots = parkingSlots.filter((slot) => 
    slot.city?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    slot.sub_city?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    slot.woreda?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    slot.location_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return <div className="agent-slots-loading">Loading parking areas and slots...</div>;
  if (error) return <div className="agent-slots-error">{error}</div>;

  return (
    <div className="agent-slots-container">
      <div className="agent-slots-header">
        <h2>Parking Area Management</h2>
        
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

      {parkingSlots.length === 0 ? (
        <div className="no-slots-message">No parking Area found for this agent.</div>
      ) : (
        <div className="agent-slots-management">
          <div className="parking-slots-section">
            <h3>Select a Parking Area:</h3>
            <div className="parking-slots-table-container">
              <table className="parking-slots-table">
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>City</th>
                    <th>Sub City</th>
                    <th>Woreda</th>
                    <th>Location</th>
                    <th>Coordinates</th>
                    <th>Image</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredParkingSlots.map((parkingSlot) => (
                    <tr
                      key={parkingSlot.id}
                      className={`parking-slot-row ${selectedParkingSlotId === parkingSlot.id ? 'active' : ''}`}
                      onClick={() => handleParkingSlotSelect(parkingSlot.id)}
                    >
                      <td>{parkingSlot.id}</td>
                      <td>{parkingSlot.city || 'N/A'}</td>
                      <td>{parkingSlot.sub_city || 'N/A'}</td>
                      <td>{parkingSlot.woreda || 'N/A'}</td>
                      <td>{parkingSlot.location_name || 'N/A'}</td>
                      <td className="parking-coordinates-cell">
                        {(parkingSlot.latitude && parkingSlot.longitude) ? (
                          <span 
                            className="parking-coordinates-display clickable-coordinates"
                            onClick={(e) => handleCoordinateClick(e, parkingSlot)}
                            title="Click to edit coordinates"
                          >
                            📍 {parseFloat(parkingSlot.latitude).toFixed(4)},<br/> {parseFloat(parkingSlot.longitude).toFixed(4)}
                          </span>
                        ) : (
                          <span 
                            className="parking-coordinates-missing clickable-coordinates"
                            onClick={(e) => handleCoordinateClick(e, parkingSlot)}
                            title="Click to set coordinates"
                          >
                            📍 Not Set
                          </span>
                        )}
                      </td>
                      <td>
                        {parkingSlotImages[parkingSlot.id] ? (
                          <button
                            className="action-button image-options-button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openImageModal(parkingSlot, 'view');
                            }}
                            title="View Image Options"
                            style={{ marginTop: "10px", marginBottom: "auto" }}
                          >
                            view/update
                          </button>
                        ) : (
                          <button
                            className="action-button add-image-button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openImageModal(parkingSlot, 'add');
                            }}
                            title="Add Image"
                            style={{ marginTop: "10px", marginBottom: "auto" }}
                          >
                            Add Image
                          </button>
                        )}
                      </td>
                      <td>
                        <div className="action-buttons-group">
                          <button
                            className="action-button register-slot-button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openRegisterModal(parkingSlot);
                            }}
                            style={{ marginTop: "10px", marginBottom: "auto" }}
                          >
                            Register Slot
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="individual-slots-section">
            <h3>Individual slot</h3>
            {selectedParkingSlotId ? (
              loadingSlots ? (
                <div className="loading-container">
                  <div className="loading-spinner"></div>
                  <p>Loading slot...</p>
                </div>
              ) : slots.length === 0 ? (
                <div className="individual-no-slots-message">
                  No slot found for this parking Area.
                </div>
              ) : (
                <div className="individual-slots-table-container">
                  <table className="individual-slots-table">
                    <thead>
                      <tr>
                        <th>Slot Number</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {slots.map((slot) => (
                        <tr key={slot.id} className={`individual-slot-row ${slot.status}`}>
                          <td className="individual-slot-number">{slot.slot_number}</td>
                          <td>
                            <span className={`individual-status-badge ${slot.status || 'unknown'}`}>
                              {slot.status}
                            </span>
                          </td>
                          <td className="individual-action-buttons">
                            <button
                              className="individual-status-button free"
                              onClick={() => updateSlotStatus(slot.id, 'free')}
                              disabled={slot.status === 'free'}
                            >
                              Set Free
                            </button>
                            <button
                              className="individual-status-button occupied"
                              onClick={() => updateSlotStatus(slot.id, 'occupied')}
                              disabled={slot.status === 'occupied'}
                            >
                              Set Occupied
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="individual-selection-prompt">
                Please select a parking Area to view its individual area.
              </div>
            )}
          </div>
        </div>
      )}

      {showRegisterModal && selectedParkingArea && (
        <Modal onClose={closeRegisterModal}>
          <div className="register-slot-modal">
            <h3>Register New Slot for Parking Area #{selectedParkingArea.id}</h3>
            <p><strong>Location:</strong> {selectedParkingArea.location_name || 'N/A'}</p>
            <RegisterSlots 
              parkingAreaId={selectedParkingArea.id}
              agentEmail={localStorage.getItem('UserEmail')}
              onClose={closeRegisterModal}
              onRegistered={() => {
                // Refresh slots for the selected parking area after registration
                if (selectedParkingArea.id) {
                  handleParkingSlotSelect(selectedParkingArea.id);
                }
              }}
            />
          </div>
        </Modal>
      )}

      <ImageCard
        isVisible={showImageModal}
        onClose={closeImageModal}
        parkingArea={selectedImageArea}
        currentImage={currentImage}
        imageDetails={imageDetails}
        imageLoading={imageLoading}
        imageFile={imageFile}
        imagePreview={imagePreview}
        onImageFileChange={handleImageFileChange}
        onImageUpload={handleImageUpload}
        imageAction={imageAction}
        setImageAction={setImageAction}
      />
      
      {/* Coordinate Editor Modal */}
      {showCoordinateEditor && selectedCoordinateArea && (
        <ErrorBoundary>
          <CoordinateEditor
            isOpen={showCoordinateEditor}
            onClose={handleCoordinateEditorClose}
            parkingArea={selectedCoordinateArea}
            onSave={handleCoordinateSave}
            mode={selectedCoordinateArea.latitude && selectedCoordinateArea.longitude ? 'edit' : 'add'}
          />
        </ErrorBoundary>
      )}
      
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
}

export default AgentSlots;
