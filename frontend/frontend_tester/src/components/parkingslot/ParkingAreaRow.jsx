import { useState } from 'react';
import { FaEdit, FaTrash, FaEye } from 'react-icons/fa';
import CoordinateEditor from './CoordinateEditor';
import { parkingSlotService } from '../../services/api';

const ParkingAreaRow = ({ 
  area, 
  
  
  onEditArea,
  onViewImage,
  onAddImage,
  onUpdateImage,
  uploadingImage,
  onCoordinateUpdate // New prop for coordinate updates
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [showCoordinateEditor, setShowCoordinateEditor] = useState(false);

  const handleEdit = () => {
    if (onEditArea) {
      onEditArea(area);
    }
  };

  

  const handleViewImage = () => {
    if (onViewImage) {
      onViewImage(area);
    }
  };

  const handleAddImage = () => {
    if (onAddImage) {
      onAddImage(area);
    }
  };

  const handleCoordinateClick = () => {
    setShowCoordinateEditor(true);
  };

  const handleCoordinateEditorClose = () => {
    setShowCoordinateEditor(false);
  };

  const handleCoordinateSave = async (coordinates) => {
    try {
      const currentUserEmail = localStorage.getItem('UserEmail');
      if (!currentUserEmail) {
        alert('User email not found. Please log in again.');
        return;
      }

      setIsLoading(true);
      
      // Prepare the update payload with all required fields plus coordinates
      const updateData = {
        agent_email: currentUserEmail,
        city: area.city,
        sub_city: area.sub_city,
        woreda: area.woreda,
        location_name: area.location_name,
        status: area.status,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude
      };
      
      const response = await parkingSlotService.updateParkingSlot(
        area.id,
        updateData
      );

      if (response.data) {
        // Update the area data with new coordinates
        const updatedArea = {
          ...area,
          latitude: coordinates.latitude,
          longitude: coordinates.longitude
        };
        
        if (onCoordinateUpdate) {
          onCoordinateUpdate(updatedArea);
        }
        
        setShowCoordinateEditor(false);
        alert('Coordinates updated successfully!');
      }
    } catch (error) {
      console.error('Error updating coordinates:', error);
      const errorMessage = error.response?.data?.message || 'Failed to update coordinates. Please try again.';
      alert(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <tr
        className={`parking-area-row ${area.status === 'available' ? 'available-row' : 'unavailable-row'} ${isRemoving ? 'removing' : ''}`}
      >
      <td>{area.location_name}</td>
      <td>{area.city}</td>
      <td>{area.sub_city}</td>
      <td>{area.woreda}</td>
      <td>
        {area.latitude && area.longitude ? (
          <div 
            className="parking-coordinates-display clickable-coordinates" 
            onClick={handleCoordinateClick}
            title="Click to edit coordinates"
          >
            <div className="parking-coord-item">
              <span className="parking-coord-label">📍</span>
             <span className="parking-coord-values">
  {parseFloat(area.latitude).toFixed(4)},<br />
  {parseFloat(area.longitude).toFixed(4)}
</span>

            </div>
            <div className="parking-coord-status parking-coord-available">
              GPS Available
            </div>
          </div>
        ) : (
          <div 
            className="parking-coordinates-display clickable-coordinates" 
            onClick={handleCoordinateClick}
            title="Click to set coordinates"
          >
            <div className="parking-coord-status parking-coord-missing">
              📍 Not Set
            </div>
          </div>
        )}
      </td>
      <td>{area.agent?.name || 'N/A'}</td>
      <td>{area.agent?.email || 'N/A'}</td>
      <td>
        <span className={`status-badge ${area.status}`}>
           {area.status === 'available' ? '✔' : '❌'}
          
        </span>
      </td>
      <td>
        {area.image_path ? (
          <button
            className="view-update-btn"
            onClick={handleViewImage}
            disabled={uploadingImage === area.id || isLoading}
          >
            {uploadingImage === area.id ? 'Loading...' : 'View/Update'}
          </button>
        ) : (
          <button
            className="add-image-btn"
            onClick={handleAddImage}
            disabled={uploadingImage === area.id || isLoading}
          >
            {uploadingImage === area.id ? 'Uploading...' : 'Add Image'}
          </button>
        )}
      </td>
      <td>
        <div className="action-buttons-row">
          <button
            className="edit-btn"
            onClick={handleEdit}
            title="Edit parking area"
            disabled={isLoading}
          >
            <FaEdit /> Edit
          </button>
          
        </div>
      </td>
    </tr>
    
    {/* Coordinate Editor Modal */}
    {showCoordinateEditor && (
      <CoordinateEditor
        isOpen={showCoordinateEditor}
        onClose={handleCoordinateEditorClose}
        parkingArea={area}
        onSave={handleCoordinateSave}
        mode={area.latitude && area.longitude ? 'edit' : 'add'}
      />
    )}
    </>
  );
};

export default ParkingAreaRow;