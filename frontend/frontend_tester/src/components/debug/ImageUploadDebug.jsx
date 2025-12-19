import React, { useState } from 'react';
import { parkingSlotService } from '../../services/api';

const ImageUploadDebug = () => {
  const [file, setFile] = useState(null);
  const [slotId, setSlotId] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    setFile(selectedFile);
    console.log('File selected:', selectedFile);
  };

  const handleUpload = async () => {
    if (!file || !slotId || !agentEmail) {
      alert('Please fill all fields and select a file');
      return;
    }

    setLoading(true);
    try {
      console.log('Attempting upload with:', { slotId, agentEmail, file });
      const response = await parkingSlotService.addParkingSlotImage(slotId, agentEmail, file);
      setResult({ success: true, data: response.data });
      console.log('Upload successful:', response.data);
    } catch (error) {
      setResult({ success: false, error: error.response?.data || error.message });
      console.error('Upload failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleViewImage = async () => {
    if (!slotId || !agentEmail) {
      alert('Please fill slot ID and agent email');
      return;
    }

    setLoading(true);
    try {
      console.log('Attempting to view image with:', { slotId, agentEmail });
      const response = await parkingSlotService.viewParkingSlotImage(slotId, agentEmail);
      setResult({ success: true, data: response.data });
      console.log('View successful:', response.data);
    } catch (error) {
      setResult({ success: false, error: error.response?.data || error.message });
      console.error('View failed:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto' }}>
      <h2>Image Upload Debug Tool</h2>
      
      <div style={{ marginBottom: '15px' }}>
        <label>Slot ID:</label>
        <input
          type="number"
          value={slotId}
          onChange={(e) => setSlotId(e.target.value)}
          placeholder="Enter parking slot ID"
          style={{ width: '100%', padding: '8px', marginTop: '5px' }}
        />
      </div>

      <div style={{ marginBottom: '15px' }}>
        <label>Agent Email:</label>
        <input
          type="email"
          value={agentEmail}
          onChange={(e) => setAgentEmail(e.target.value)}
          placeholder="Enter agent email"
          style={{ width: '100%', padding: '8px', marginTop: '5px' }}
        />
      </div>

      <div style={{ marginBottom: '15px' }}>
        <label>Image File:</label>
        <input
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          style={{ width: '100%', padding: '8px', marginTop: '5px' }}
        />
        {file && (
          <div style={{ marginTop: '5px', fontSize: '12px', color: '#666' }}>
            Selected: {file.name} ({(file.size / 1024).toFixed(2)} KB)
          </div>
        )}
      </div>

      <div style={{ marginBottom: '15px' }}>
        <button
          onClick={handleUpload}
          disabled={loading || !file || !slotId || !agentEmail}
          style={{
            padding: '10px 20px',
            marginRight: '10px',
            backgroundColor: '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer'
          }}
        >
          {loading ? 'Uploading...' : 'Upload Image'}
        </button>

        <button
          onClick={handleViewImage}
          disabled={loading || !slotId || !agentEmail}
          style={{
            padding: '10px 20px',
            backgroundColor: '#28a745',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer'
          }}
        >
          {loading ? 'Loading...' : 'View Image'}
        </button>
      </div>

      {result && (
        <div style={{
          padding: '15px',
          backgroundColor: result.success ? '#d4edda' : '#f8d7da',
          border: `1px solid ${result.success ? '#c3e6cb' : '#f5c6cb'}`,
          borderRadius: '4px',
          marginTop: '20px'
        }}>
          <h4>{result.success ? 'Success' : 'Error'}</h4>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: '12px' }}>
            {JSON.stringify(result.success ? result.data : result.error, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};

export default ImageUploadDebug;