import { useState, useEffect } from 'react';
import { parkingSlotService } from '../../services/api';
import { FaSearch, FaPlus, FaUserPlus, FaEdit } from 'react-icons/fa';
import './ParkingAreaList.css';
import Modal from '../Modal';
import CreateParkingSlot from './CreateParkingSlot';
import UpdateParkingSlot from './UpdateParkingSlot';
import AgentParkingSlots from './AgentParkingSlots';
import ParkingSlotSidebar from './ParkingSlotSidebar';
import ParkingAreaRow from './ParkingAreaRow';
import AdminImageCard from './AdminImageCard';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

function ParkingAreaList() {
  const [parkingAreas, setParkingAreas] = useState([]);
  const [filteredAreas, setFilteredAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 7;
  const [paginatedAreas, setPaginatedAreas] = useState([]);
  
  const [modal, setModal] = useState({
    show: false,
    type: '',
    data: null
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Enhanced image management state
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImageArea, setSelectedImageArea] = useState(null);
  const [currentImage, setCurrentImage] = useState(null);
  const [imageDetails, setImageDetails] = useState(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageAction, setImageAction] = useState('view'); // 'view', 'add', 'update'
  const [uploadingImage, setUploadingImage] = useState(null);

  useEffect(() => {
    fetchParkingAreas();
  }, []);

  useEffect(() => {
    const searchTermLower = searchTerm.toLowerCase();
    const results = parkingAreas.filter(area => {
      // Check if any of the area properties match the search term
      const areaMatch = [
        area.location_name?.toLowerCase().includes(searchTermLower),
        area.city?.toLowerCase().includes(searchTermLower),
        area.sub_city?.toLowerCase().includes(searchTermLower),
        area.woreda?.toLowerCase().includes(searchTermLower),
        area.status?.toLowerCase().includes(searchTermLower)
      ].some(Boolean);

      // Check if agent name or email matches the search term
      const agentMatch = [
        area.agent?.name?.toLowerCase().includes(searchTermLower),
        area.agent?.email?.toLowerCase().includes(searchTermLower)
      ].some(Boolean);

      return areaMatch || agentMatch;
    });
    setFilteredAreas(results);
    
    // Reset to first page when search changes
    setCurrentPage(1);
  }, [searchTerm, parkingAreas]);

  // Pagination effect - update paginated areas when filtered areas or current page changes
  useEffect(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginated = filteredAreas.slice(startIndex, endIndex);
    setPaginatedAreas(paginated);
  }, [filteredAreas, currentPage, itemsPerPage]);

  // Calculate pagination info
  const totalPages = Math.ceil(filteredAreas.length / itemsPerPage);
  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, filteredAreas.length);

  // Pagination handlers
  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const showNotification = (message, type = 'info') => {
    if (type === 'error') {
      toast.error(message);
    } else if (type === 'success') {
      toast.success(message);
    } else {
      toast.info(message);
    }
  };

  // Enhanced image handling functions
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

    const currentUserEmail = localStorage.getItem('UserEmail');
    if (!currentUserEmail) {
      showNotification('User email not found. Please login again.', 'error');
      return;
    }

    setImageLoading(true);
    
    try {
      let response;
      if (imageAction === 'add') {
        response = await parkingSlotService.addParkingSlotImage(
          selectedImageArea.id,
          currentUserEmail,
          imageFile
        );
      } else if (imageAction === 'update') {
        response = await parkingSlotService.updateParkingSlotImage(
          selectedImageArea.id,
          currentUserEmail,
          imageFile
        );
      }

      // Update the parking areas list
      setParkingAreas(prevAreas => 
        prevAreas.map(area => 
          area.id === selectedImageArea.id 
            ? { ...area, image_path: response.data.parking_slot.image_path }
            : area
        )
      );
      
      setFilteredAreas(prevAreas => 
        prevAreas.map(area => 
          area.id === selectedImageArea.id 
            ? { ...area, image_path: response.data.parking_slot.image_path }
            : area
        )
      );

      showNotification(
        `Image ${imageAction === 'add' ? 'added' : 'updated'} successfully!`, 
        'success'
      );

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

  const closeImageModal = () => {
    setShowImageModal(false);
    setSelectedImageArea(null);
    setCurrentImage(null);
    setImageDetails(null);
    setImageFile(null);
    setImagePreview(null);
    setImageAction('view');
    setImageLoading(false);
  };

  const fetchParkingAreas = async () => {
    try {
      setLoading(true);
      const response = await parkingSlotService.getAllParkingSlots();
      setParkingAreas(response.data.parking_slots || []);
      setFilteredAreas(response.data.parking_slots || []);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching parking areas:', err);
      setError(err.response?.data?.message || 'Error loading parking areas');
      setLoading(false);
    }
  };

  const handleCreateArea = () => {
    setModal({
      show: true,
      type: 'create'
    });
  };

  const handleAgentArea = () => {
    setModal({
      show: true,
      type: 'agent'
    });
  };

  const handleEditArea = (area) => {
    setModal({
      show: true,
      type: 'update',
      data: area
    });
  };

  const handleUpdateArea = () => {
    setModal({
      show: true,
      type: 'update'
    });
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const closeModal = () => {
    setModal({
      show: false,
      type: ''
    });
  };

  const handleModalSuccess = async (newArea = null, updatedArea = null) => {
    if (newArea) {
      // For new areas, fetch the complete data with agent info
      try {
        const response = await parkingSlotService.getAllParkingSlots();
        const areas = response.data.parking_slots || [];
        const completeNewArea = areas.find(area => area.id === newArea.id);
        
        if (completeNewArea) {
          // Add complete area data to the list
          setParkingAreas(prevAreas => {
            const existingIndex = prevAreas.findIndex(area => area.id === newArea.id);
            if (existingIndex >= 0) {
              // Update existing area
              const updatedAreas = [...prevAreas];
              updatedAreas[existingIndex] = completeNewArea;
              return updatedAreas;
            } else {
              // Add new area
              return [...prevAreas, completeNewArea];
            }
          });
          
          setFilteredAreas(prevAreas => {
            const existingIndex = prevAreas.findIndex(area => area.id === newArea.id);
            if (existingIndex >= 0) {
              // Update existing area
              const updatedAreas = [...prevAreas];
              updatedAreas[existingIndex] = completeNewArea;
              return updatedAreas;
            } else {
              // Add new area
              return [...prevAreas, completeNewArea];
            }
          });
        } else {
          // Fallback: add the area as provided
          setParkingAreas(prevAreas => [...prevAreas, newArea]);
          setFilteredAreas(prevAreas => [...prevAreas, newArea]);
        }
      } catch (error) {
        console.error('Error fetching complete area data:', error);
        // Fallback: add the area as provided
        setParkingAreas(prevAreas => [...prevAreas, newArea]);
        setFilteredAreas(prevAreas => [...prevAreas, newArea]);
      }
      
      // Reset to first page to show the new area
      setCurrentPage(1);
    } else if (updatedArea) {
      // For updated areas, also fetch complete data
      try {
        const response = await parkingSlotService.getAllParkingSlots();
        const areas = response.data.parking_slots || [];
        const completeUpdatedArea = areas.find(area => area.id === updatedArea.id);
        
        if (completeUpdatedArea) {
          // Update with complete area data
          setParkingAreas(prevAreas => 
            prevAreas.map(area => area.id === updatedArea.id ? completeUpdatedArea : area)
          );
          setFilteredAreas(prevAreas => 
            prevAreas.map(area => area.id === updatedArea.id ? completeUpdatedArea : area)
          );
        } else {
          // Fallback: update with provided data
          setParkingAreas(prevAreas => 
            prevAreas.map(area => area.id === updatedArea.id ? updatedArea : area)
          );
          setFilteredAreas(prevAreas => 
            prevAreas.map(area => area.id === updatedArea.id ? updatedArea : area)
          );
        }
      } catch (error) {
        console.error('Error fetching complete updated area data:', error);
        // Fallback: update with provided data
        setParkingAreas(prevAreas => 
          prevAreas.map(area => area.id === updatedArea.id ? updatedArea : area)
        );
        setFilteredAreas(prevAreas => 
          prevAreas.map(area => area.id === updatedArea.id ? updatedArea : area)
        );
      }
    } else {
      // Fallback to full refresh
      fetchParkingAreas();
    }
    closeModal();
  };

  const handleAreaDelete = (areaId) => {
    // Remove area from the list without full refresh
    setParkingAreas(prevAreas => prevAreas.filter(area => area.id !== areaId));
    setFilteredAreas(prevAreas => prevAreas.filter(area => area.id !== areaId));
    
    // Adjust current page if necessary
    const newTotalPages = Math.ceil((filteredAreas.length - 1) / itemsPerPage);
    if (currentPage > newTotalPages && newTotalPages > 0) {
      setCurrentPage(newTotalPages);
    }
  };

  const handleAreaUpdate = (updatedArea) => {
    // Update area in the list
    setParkingAreas(prevAreas => 
      prevAreas.map(area => area.id === updatedArea.id ? updatedArea : area)
    );
    setFilteredAreas(prevAreas => 
      prevAreas.map(area => area.id === updatedArea.id ? updatedArea : area)
    );
  };

  const handleCoordinateUpdate = (updatedArea) => {
    // Update area coordinates in the list
    setParkingAreas(prevAreas => 
      prevAreas.map(area => area.id === updatedArea.id ? updatedArea : area)
    );
    setFilteredAreas(prevAreas => 
      prevAreas.map(area => area.id === updatedArea.id ? updatedArea : area)
    );
  };

  const handleAddImage = (area) => {
    setSelectedImageArea(area);
    setImageAction('add');
    setShowImageModal(true);
    setCurrentImage(null);
    setImageDetails(null);
    setImageFile(null);
    setImagePreview(null);
  };

  const handleUpdateImage = (area) => {
    setSelectedImageArea(area);
    setImageAction('update');
    setShowImageModal(true);
    setCurrentImage(null);
    setImageDetails(null);
    setImageFile(null);
    setImagePreview(null);
  };

  const handleViewImage = async (area) => {
    if (!area.agent?.email) {
      showNotification('Agent email not available', 'error');
      return;
    }

    setSelectedImageArea(area);
    setImageLoading(true);
    setShowImageModal(true);
    setImageAction('view');

    try {
      const response = await parkingSlotService.viewParkingSlotImage(
        area.id,
        area.agent.email
      );
      
      setCurrentImage(response.data.image_url);
      setImageDetails(response.data);
    } catch (err) {
      console.error('Error viewing image:', err);
      const errorMessage = err.response?.data?.message || 'Failed to load image details';
      showNotification(errorMessage, 'error');
      setCurrentImage(null);
      setImageDetails(null);
    } finally {
      setImageLoading(false);
    }
  };



  return (
    <div className={`parking-area-container ${!isSidebarOpen ? 'sidebar-closed' : ''}`}>
      <ParkingSlotSidebar
        isOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
      />
      <div className="parking-area-content">
        <div className="parking-area-header">
          <h2>Parking Areas List</h2>
          
          <div className="search-action-container">
            <div className="search-container">
              <div className="search-input-container">
                <input
                  type="text"
                  placeholder="Search parking areas..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="search-input"
                  style={{paddingLeft:'40px'}}
                />
               
              </div>
              {searchTerm && (
                <div className="search-results-summary">
                  Found {filteredAreas.length} result{filteredAreas.length !== 1 ? 's' : ''} 
                  {filteredAreas.length !== parkingAreas.length && ` out of ${parkingAreas.length} total areas`}
                </div>
              )}
            </div>
            
            <div className="action-buttons">
              <button 
                className="action-btn create-btn"
                onClick={handleCreateArea}
              >
                <FaPlus className="btn-icon" />
                Create Area
              </button>
            </div>
          </div>
        </div>

        {error && (
         
          console.log({error})
        
        )}

        {loading ? (
          <div className="loading-spinner"></div>
        ) : filteredAreas.length === 0 ? (
          <div className="no-results">
            <p>No parking areas found matching your search.</p>
          </div>
        ) : (
          <>
            <div className="parking-area-table-container">
              <table className="parking-area-table">
                <thead>
                  <tr>
                    
                    <th>Location Name</th>
                    <th>City</th>
                    <th>Sub-City</th>
                    <th>Woreda</th>
                    <th>Coordinates</th>
                    <th>Agent</th>
                    <th>Agent Email</th>
                    <th>Status</th>
                    <th>Image</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedAreas.map((area) => (
                    <ParkingAreaRow
                      key={area.id}
                      area={area}
                      onAreaUpdate={handleAreaUpdate}
                      onAreaDelete={handleAreaDelete}
                      onEditArea={handleEditArea}
                      onViewImage={handleViewImage}
                      onAddImage={handleAddImage}
                      onUpdateImage={handleUpdateImage}
                      uploadingImage={uploadingImage}
                      onCoordinateUpdate={handleCoordinateUpdate}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            
            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="pagination-container">
                <div className="pagination-info">
                  <span>
                    Showing {startItem} to {endItem} of {filteredAreas.length} entries
                    {searchTerm && ` (filtered from ${parkingAreas.length} total entries)`}
                  </span>
                </div>
                
                <div className="pagination-controls">
                  <button 
                    className="pagination-btn prev-btn"
                    onClick={handlePrevPage}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </button>
                  
                  <div className="pagination-numbers">
                    {Array.from({ length: totalPages }, (_, index) => {
                      const pageNum = index + 1;
                      const isActive = pageNum === currentPage;
                      
                      // Show first page, last page, current page, and pages around current page
                      const showPage = pageNum === 1 || 
                                     pageNum === totalPages || 
                                     Math.abs(pageNum - currentPage) <= 1;
                      
                      if (!showPage) {
                        // Show ellipsis for gaps
                        if (pageNum === currentPage - 2 || pageNum === currentPage + 2) {
                          return <span key={pageNum} className="pagination-ellipsis">...</span>;
                        }
                        return null;
                      }
                      
                      return (
                        <button
                          key={pageNum}
                          className={`pagination-btn page-btn ${isActive ? 'active' : ''}`}
                          onClick={() => handlePageChange(pageNum)}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>
                  
                  <button 
                    className="pagination-btn next-btn"
                    onClick={handleNextPage}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {modal.show && (
          <Modal show={modal.show} onClose={closeModal}>
            <div className="modal-content">
              <div className="modal-header">
                <h3>{
                  modal.type === 'create' ? 'Create Parking Area' :
                  modal.type === 'agent' ? 'Agent Parking Areas' :
                  modal.type === 'update' ? 'Update Parking Area' :
                  ''
                }</h3>
              </div>
              
              <div className="modal-body">
                {modal.type === 'create' && (
                  <CreateParkingSlot 
                    onClose={closeModal} 
                    onSuccess={(newArea) => handleModalSuccess(newArea, null)} 
                  />
                )}
                {modal.type === 'agent' && (
                  <AgentParkingSlots 
                    onClose={closeModal} 
                  />
                )}
                {modal.type === 'update' && (
                  <UpdateParkingSlot 
                    onClose={closeModal} 
                    onSuccess={(newArea, updatedArea) => handleModalSuccess(newArea, updatedArea)}
                    parkingArea={modal.data}
                  />
                )}
              </div>
            </div>
          </Modal>
        )}

        {/* Enhanced Admin Image Card */}
        <AdminImageCard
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
      </div>
      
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

export default ParkingAreaList;