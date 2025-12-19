import { useState } from 'react';
import './AdminImageCard.css';

function AdminImageCard({ 
  isVisible, 
  onClose, 
  parkingArea, 
  currentImage, 
  imageDetails, 
  imageLoading, 
  imageFile,
  imagePreview,
  onImageFileChange,
  onImageUpload,
  imageAction,
  setImageAction
}) {
  if (!isVisible) return null;

  return (
    <div className="admin-image-card-overlay">
      <div className="admin-image-card-container">
        <div className="admin-image-card-header">
          <h3>Parking Area Image Management</h3>
          <button className="admin-image-card-close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="admin-image-card-content">
          {imageAction === 'view' && (
            <div className="admin-image-view-section">
              {imageLoading ? (
                <div className="admin-loading-container">
                  <div className="admin-loading-spinner"></div>
                  <p>Loading image...</p>
                </div>
              ) : currentImage ? (
                <div className="admin-image-display-card">
                  <div className="admin-image-container">
                    <img
                      src={currentImage}
                      alt={`Parking Area ${parkingArea?.id}`}
                      className="admin-parking-area-image"
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                    />
                  </div>
                  
                  <div className="admin-image-info">
                    <h4>Area Information</h4>
                    <div className="admin-info-grid">
                      <div className="admin-info-item">
                        <span className="admin-info-label">Location:</span>
                        <span className="admin-info-value">{parkingArea?.location_name}</span>
                      </div>
                      <div className="admin-info-item">
                        <span className="admin-info-label">City:</span>
                        <span className="admin-info-value">{parkingArea?.city}</span>
                      </div>
                      <div className="admin-info-item">
                        <span className="admin-info-label">Sub-City:</span>
                        <span className="admin-info-value">{parkingArea?.sub_city}</span>
                      </div>
                      <div className="admin-info-item">
                        <span className="admin-info-label">Woreda:</span>
                        <span className="admin-info-value">{parkingArea?.woreda}</span>
                      </div>
                      <div className="admin-info-item">
                        <span className="admin-info-label">Agent:</span>
                        <span className="admin-info-value">{parkingArea?.agent?.name || 'N/A'}</span>
                      </div>
                      <div className="admin-info-item">
                        <span className="admin-info-label">Status:</span>
                        <span className={`admin-status-badge ${parkingArea?.status}`}>
                          {parkingArea?.status}
                        </span>
                      </div>
                    </div>

                    {imageDetails?.image_info && (
                      <>
                        <h4>Image Details</h4>
                        <div className="admin-info-grid">
                          <div className="admin-info-item">
                            <span className="admin-info-label">File Name:</span>
                            <span className="admin-info-value">{imageDetails.image_info.file_name}</span>
                          </div>
                          <div className="admin-info-item">
                            <span className="admin-info-label">File Size:</span>
                            <span className="admin-info-value">{imageDetails.image_info.file_size}</span>
                          </div>
                          <div className="admin-info-item">
                            <span className="admin-info-label">Upload Date:</span>
                            <span className="admin-info-value">{imageDetails.image_info.upload_date}</span>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="admin-image-actions">
                    <button
                      className="admin-btn admin-btn-secondary"
                      onClick={onClose}
                    >
                      Close
                    </button>
                    <button
                      className="admin-btn admin-btn-primary"
                      onClick={() => setImageAction('update')}
                    >
                      Update Image
                    </button>
                  </div>
                </div>
              ) : (
                <div className="admin-no-image-container">
                  <div className="admin-no-image-icon">🖼️</div>
                  <h4>No Image Available</h4>
                  <p>This parking area doesn't have an image yet.</p>
                  <div className="admin-no-image-actions">
                    <button
                      className="admin-btn admin-btn-secondary"
                      onClick={onClose}
                    >
                      Close
                    </button>
                    <button
                      className="admin-btn admin-btn-success"
                      onClick={() => setImageAction('add')}
                    >
                      Add Image
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {(imageAction === 'add' || imageAction === 'update') && (
            <div className="admin-image-upload-section">
              <div className="admin-upload-header">
                <h4>
                  {imageAction === 'add' ? 'Add New Image' : 'Update Image'}
                </h4>
                <div className="admin-area-info">
                  <p><strong>Location:</strong> {parkingArea?.location_name || 'N/A'}</p>
                  <p><strong>Agent:</strong> {parkingArea?.agent?.name || 'N/A'}</p>
                </div>
              </div>
              
              <div className="admin-file-upload-area">
                <label htmlFor="adminImageFileInput" className="admin-file-upload-label">
                  <div className="admin-upload-icon">📁</div>
                  <span>Choose Image File</span>
                  <small>Supported formats: JPEG, JPG, PNG, GIF, BMP, WEBP, AVIF, SVG, TIFF, ICO, HEIC, HEIF. Max size: 10MB</small>
                </label>
                <input
                  type="file"
                  id="adminImageFileInput"
                  accept=".jpeg,.jpg,.png,.gif,.bmp,.webp,.avif,.svg,.tiff,.tif,.ico,.heic,.heif,image/*"
                  onChange={onImageFileChange}
                  className="admin-file-input-hidden"
                />
              </div>

              {imagePreview && (
                <div className="admin-image-preview-section">
                  <h5>Preview:</h5>
                  <div className="admin-preview-container">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="admin-image-preview"
                    />
                  </div>
                </div>
              )}

              <div className="admin-upload-actions">
                <button
                  className="admin-btn admin-btn-secondary"
                  onClick={onClose}
                  disabled={imageLoading}
                >
                  Cancel
                </button>
                <button
                  className="admin-btn admin-btn-success"
                  onClick={onImageUpload}
                  disabled={!imageFile || imageLoading}
                >
                  {imageLoading ? 'Uploading...' : `${imageAction === 'add' ? 'Add' : 'Update'} Image`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminImageCard;