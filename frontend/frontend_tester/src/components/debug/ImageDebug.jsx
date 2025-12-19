import { useState, useEffect } from 'react';
import { parkingSlotService } from '../../services/api';
import authService from '../../services/authService';
import './ImageDebug.css';

function ImageDebug() {
  const [parkingSlots, setParkingSlots] = useState([]);
  const [currentUser, setCurrentUser] = useState({});
  const [selectedFile, setSelectedFile] = useState(null);
  const [slotFiles, setSlotFiles] = useState({}); // Track file for each slot
  const [uploadingToSlot, setUploadingToSlot] = useState(null);
  const [debugLogs, setDebugLogs] = useState([]);

  useEffect(() => {
    // Get current user info from authService and localStorage
    const userEmail = localStorage.getItem('UserEmail');
    const userRole = localStorage.getItem('userRole'); // Note: lowercase 'u' in userRole
    const userName = localStorage.getItem('userName');
    
    // Get token from authService
    const token = authService.getToken();
    const userData = authService.getUser();
    const isAuthenticated = authService.isAuthenticated();
    
    // Get all localStorage keys for debugging
    const allLocalStorageKeys = Object.keys(localStorage);
    
    setCurrentUser({
      email: userEmail,
      role: userRole,
      name: userName,
      hasToken: !!token,
      isAuthenticated: isAuthenticated,
      userData: userData
    });

    addLog('=== AUTHENTICATION DEBUG ===');
    addLog(`UserEmail (localStorage): ${userEmail}`);
    addLog(`userRole (localStorage): ${userRole}`);
    addLog(`userName (localStorage): ${userName}`);
    addLog(`Token (authService): ${token ? 'EXISTS' : 'MISSING'}`);
    addLog(`Is Authenticated: ${isAuthenticated}`);
    addLog(`User Data (authService): ${JSON.stringify(userData, null, 2)}`);
    addLog(`All localStorage keys: ${allLocalStorageKeys.join(', ')}`);
    addLog('==========================');

    // Fetch parking slots
    fetchParkingSlots();
  }, []);

  const addLog = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    const logEntry = {
      id: Date.now() + Math.random(),
      timestamp,
      message,
      type // 'info', 'success', 'error', 'warning'
    };
    setDebugLogs(prev => [...prev, logEntry]);
    console.log(`🔍 [ImageDebug] ${message}`);
  };

  const fetchParkingSlots = async () => {
    try {
      addLog('Fetching parking slots...');
      const response = await parkingSlotService.getAllParkingSlots();
      setParkingSlots(response.data.parking_slots || []);
      addLog(`Found ${response.data.parking_slots?.length || 0} parking slots`, 'success');
    } catch (error) {
      addLog(`Error fetching parking slots: ${error.message}`, 'error');
      console.error('Error fetching parking slots:', error);
    }
  };

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    setSelectedFile(file);
    
    if (file) {
      addLog(`File selected: ${file.name} | Size: ${(file.size / 1024).toFixed(2)} KB | Type: ${file.type}`, 'success');
    } else {
      addLog('No file selected', 'warning');
    }
  };

  const handleSlotFileSelect = (slot, file) => {
    setSlotFiles(prev => ({ ...prev, [slot.id]: file }));
    
    if (file) {
      addLog(`File selected for slot ${slot.id}: ${file.name} | Size: ${(file.size / 1024).toFixed(2)} KB | Type: ${file.type}`, 'success');
    }
  };

  const handleUploadImage = async (slot) => {
    const fileToUpload = slotFiles[slot.id];
    
    if (!fileToUpload) {
      addLog('❌ No file selected for upload', 'error');
      alert('Please select a file first by clicking "Choose File" button');
      return;
    }

    const currentUserEmail = localStorage.getItem('UserEmail');
    
    addLog(`🚀 Starting upload for slot ${slot.id} (${slot.location_name})`);
    addLog(`📋 Upload Details:`);
    addLog(`  - Slot ID: ${slot.id}`);
    addLog(`  - Slot Location: ${slot.location_name}`);
    addLog(`  - Slot Agent: ${slot.agent?.name} (${slot.agent?.email})`);
    addLog(`  - Current User Email: ${currentUserEmail}`);
    addLog(`  - File: ${fileToUpload.name} (${fileToUpload.type}, ${(fileToUpload.size / 1024).toFixed(2)} KB)`);

    setUploadingToSlot(slot.id);

    try {
      const response = await parkingSlotService.addParkingSlotImage(
        slot.id,
        currentUserEmail, // This sends the current user's email as agent_email
        fileToUpload
      );

      addLog(`✅ Upload successful for slot ${slot.id}`, 'success');
      addLog(`📝 Response: ${JSON.stringify(response.data, null, 2)}`, 'success');
      
      // Refresh parking slots to see updated image
      fetchParkingSlots();
      
      // Reset file selection for this slot
      setSlotFiles(prev => ({ ...prev, [slot.id]: null }));
      
    } catch (error) {
      addLog(`❌ Upload failed for slot ${slot.id}`, 'error');
      addLog(`📝 Error Details:`, 'error');
      addLog(`  - Status: ${error.response?.status}`, 'error');
      addLog(`  - Message: ${error.response?.data?.message}`, 'error');
      if (error.response?.data?.errors) {
        addLog(`  - Validation Errors: ${JSON.stringify(error.response.data.errors, null, 2)}`, 'error');
      }
      console.error('Upload error:', error);
    } finally {
      setUploadingToSlot(null);
    }
  };

  const clearLogs = () => {
    setDebugLogs([]);
  };

  const handleLogout = () => {
    addLog('🚪 Logging out...');
    authService.logout(); // This will clear auth data and redirect
  };

  return (
    <div className="image-debug-container">
      <div className="debug-header">
        <h2>🐛 Image Upload Debug Tool</h2>
        <div className="current-user-info">
          <div className="user-details">
            <strong>Current User:</strong> {currentUser.email || 'Not logged in'}
            <span className={`role-badge ${currentUser.role}`}>({currentUser.role || 'No Role'})</span>
            {currentUser.name && <span className="user-name">| {currentUser.name}</span>}
          </div>
          <div className="auth-status">
            <span className={`auth-badge ${currentUser.isAuthenticated ? 'authenticated' : 'not-authenticated'}`}>
              {currentUser.isAuthenticated ? '🔓 Authenticated' : '🔒 Not Authenticated'}
            </span>
            <span className={`token-badge ${currentUser.hasToken ? 'has-token' : 'no-token'}`}>
              {currentUser.hasToken ? '🎫 Token: YES' : '❌ Token: NO'}
            </span>
            <button onClick={handleLogout} className="logout-btn">Logout</button>
          </div>
        </div>
      </div>

      <div className="file-upload-section">
        <h3>📁 File Selection</h3>
        <input 
          id="file-input"
          type="file" 
          accept="image/*" 
          onChange={handleFileSelect}
          className="file-input"
        />
        {selectedFile && (
          <div className="selected-file-info">
            <strong>Selected:</strong> {selectedFile.name} ({(selectedFile.size / 1024).toFixed(2)} KB)
          </div>
        )}
      </div>

      <div className="parking-slots-section">
        <h3>🅿️ Parking Slots ({parkingSlots.length})</h3>
        <div className="slots-grid">
          {parkingSlots.map((slot) => (
            <div key={slot.id} className={`slot-card ${slot.status}`}>
              <div className="slot-header">
                <h4>ID: {slot.id} - {slot.location_name}</h4>
                <span className={`status-badge ${slot.status}`}>{slot.status}</span>
              </div>
              
              <div className="slot-details">
                <p><strong>Agent:</strong> {slot.agent?.name || 'N/A'}</p>
                <p><strong>Email:</strong> {slot.agent?.email || 'N/A'}</p>
                <p><strong>Image:</strong> {slot.image_path ? '✅ EXISTS' : '❌ NONE'}</p>
                {slotFiles[slot.id] && (
                  <p><strong>Selected File:</strong> {slotFiles[slot.id].name} ({(slotFiles[slot.id].size / 1024).toFixed(2)} KB)</p>
                )}
              </div>

              <div className="slot-actions">
                <div className="file-upload-row">
                  <label className="choose-file-btn">
                    📁 Choose File
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files[0];
                        handleSlotFileSelect(slot, file);
                        // Reset input to allow selecting same file again
                        e.target.value = '';
                      }}
                      disabled={uploadingToSlot === slot.id}
                    />
                  </label>
                  
                  <button
                    onClick={() => handleUploadImage(slot)}
                    disabled={uploadingToSlot === slot.id || !slotFiles[slot.id]}
                    className={`upload-btn ${uploadingToSlot === slot.id ? 'uploading' : ''}`}
                  >
                    {uploadingToSlot === slot.id ? '⏳ Uploading...' : '📤 Upload'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="debug-logs-section">
        <div className="logs-header">
          <h3>📋 Debug Logs ({debugLogs.length})</h3>
          <button onClick={clearLogs} className="clear-logs-btn">Clear Logs</button>
        </div>
        <div className="logs-container">
          {debugLogs.map((log, index) => (
            <div key={log.id || index} className={`log-entry log-${log.type || 'info'}`}>
              {typeof log === 'string' ? log : `[${log.timestamp}] ${log.message}`}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default ImageDebug;
