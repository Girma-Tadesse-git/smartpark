import { useState } from 'react';
import './ImageCard.css';

function ImageCard({ 
  isVisible, 
  onClose, 
  parkingArea, 
  currentImage, 
  imageDetails, 
  imageLoading, 
  onUpdateImage,
  onAddImage,
  imageFile,
  imagePreview,
  onImageFileChange,
  onImageUpload,
  imageAction,
  setImageAction
}) {
  if (!isVisible) return null;

  return (
    <div className="image-card-overlay">
      <div className="image-card-containerr">
        <div className="image-card-header">
          <h3>Parking Area Image</h3>
          <button className="image-card-closee" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="image-card-content">
          {imageAction === 'view' && (
            <div className="image-view-section">
              {imageLoading ? (
                <div className="loading-container">
                  <div className="loading-spinner"></div>
                  <p>Loading image...</p>
                </div>
              ) : currentImage ? (
                <div className="image-display-card">
                  <div className="image-container">
                    <img
                      src={currentImage}
                      alt={`Parking Area ${parkingArea?.id}`}
                      className="parking-area-image"
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                    />
                  </div>
                  
                  {imageDetails && (
                    <div className="image-details-section">
                      <h4>Image Details</h4>
                      <div className="details-grid">
                        <div className="detail-item">
                          <span className="detail-label">Name:</span>
                          <span className="detail-value">{imageDetails.name}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Dimensions:</span>
                          <span className="detail-value">{imageDetails.dimensions}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Type:</span>
                          <span className="detail-value">{imageDetails.type}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Location:</span>
                          <span className="detail-value">{parkingArea?.location_name || 'N/A'}</span>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div className="image-card-actions">
                    <button
                      className="bbtn bbtn-secondary"
                      onClick={onClose}
                    >
                      Close
                    </button>
                    <button
                      className="bbtn bbtn-primary"
                      onClick={() => setImageAction('update')}
                    >
                      Update Image
                    </button>
                  </div>
                </div>
              ) : (
                <div className="no-image-section">
                  <div className="no-image-icon">📷</div>
                  <p>No image available for this parking area</p>
                  <button
                    className="btn btn-primary"
                    onClick={() => setImageAction('add')}
                  >
                    Add Image
                  </button>
                </div>
              )}
            </div>
          )}

          {(imageAction === 'add' || imageAction === 'update') && (
            <div className="image-upload-section">
              <div className="upload-header">
                <h4>
                  {imageAction === 'add' ? 'Add New Image' : 'Update Image'}
                </h4>
                <p><strong>Location:</strong> {parkingArea?.location_name || 'N/A'}</p>
              </div>
              
              <div className="file-upload-area">
                <label htmlFor="imageFileInput" className="file-upload-label">
                  <div className="upload-icon">📁</div>
                  <span>Choose Image File</span>
                 <small>Supported formats: JPEG, JPG, PNG, GIF, BMP, WEBP, AVIF, SVG, TIFF, ICO, HEIC, HEIF. Max size: 10MB</small>
                </label>
                <input
                  type="file"
                  id="imageFileInput"
                  accept=".jpeg,.jpg,.png,.gif,.bmp,.webp,.avif,.svg,.tiff,.tif,.ico,.heic,.heif,image/*"
                  onChange={onImageFileChange}
                  className="file-input-hidden"
                />
              </div>

              {imagePreview && (
                <div className="image-preview-section">
                  <h5>Preview:</h5>
                  <div className="preview-container">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="image-preview"
                    />
                  </div>
                </div>
              )}

              <div className="upload-actions">
                <button
                  className="bbtn bbtn-secondary"
                  onClick={onClose}
                  disabled={imageLoading}
                >
                  Cancel
                </button>
                <button
                  className="bbtn bbtn-success"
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

export default ImageCard;