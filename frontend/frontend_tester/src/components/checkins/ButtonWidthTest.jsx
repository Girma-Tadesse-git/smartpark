import { useState } from 'react';
import './CheckInOut.css';
import './CheckInRowDynamic.css';

/**
 * Simple test component to demonstrate fixed button width
 * Shows how buttons maintain consistent width during state changes
 */
const ButtonWidthTest = () => {
  const [isProcessing1, setIsProcessing1] = useState(false);
  const [isProcessing2, setIsProcessing2] = useState(false);

  const simulateCheckIn = () => {
    setIsProcessing1(true);
    setTimeout(() => setIsProcessing1(false), 3000);
  };

  const simulateCheckOut = () => {
    setIsProcessing2(true);
    setTimeout(() => setIsProcessing2(false), 3000);
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <h2>🔧 Button Width Consistency Test</h2>
      <p>This test demonstrates that buttons maintain consistent width during loading states.</p>
      
      <div style={{ 
        background: '#f8f9fa', 
        padding: '20px', 
        borderRadius: '8px', 
        marginBottom: '20px' 
      }}>
        <h3>✅ Fixed Width Solution</h3>
        <p>Buttons now have:</p>
        <ul>
          <li><code>min-width: 100px</code> - Prevents width changes</li>
          <li><code>text-align: center</code> - Centers text content</li>
          <li><code>white-space: nowrap</code> - Prevents text wrapping</li>
          <li><code>box-sizing: border-box</code> - Consistent sizing</li>
        </ul>
      </div>

      <div style={{ 
        background: 'white', 
        padding: '20px', 
        borderRadius: '8px', 
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)' 
      }}>
        <h3>Test Buttons</h3>
        <p>Click the buttons below and watch them maintain consistent width:</p>
        
        <table className="slots-table" style={{ marginTop: '20px' }}>
          <thead>
            <tr>
              <th>Slot</th>
              <th>Status</th>
              <th>Action</th>
              <th>Width Test</th>
            </tr>
          </thead>
          <tbody>
            <tr className="slot-row">
              <td>A01</td>
              <td>
                <span className="status-badge free">free</span>
              </td>
              <td className="action-buttons">
                <button
                  className={`action-button check-in-button ${isProcessing1 ? 'processing' : ''}`}
                  onClick={simulateCheckIn}
                  disabled={isProcessing1}
                >
                  {isProcessing1 ? (
                    <span className="button-loading">
                      <span className="spinner"></span>
                      Processing...
                    </span>
                  ) : 'Check In'}
                </button>
              </td>
              <td>
                <div style={{ 
                  border: '1px dashed #ccc', 
                  padding: '2px',
                  display: 'inline-block',
                  background: isProcessing1 ? '#fff3cd' : '#d4edda'
                }}>
                  Width: {isProcessing1 ? 'Processing State' : 'Normal State'}
                </div>
              </td>
            </tr>
            
            <tr className="slot-row">
              <td>A02</td>
              <td>
                <span className="status-badge occupied">occupied</span>
              </td>
              <td className="action-buttons">
                <button
                  className={`action-button check-out-button ${isProcessing2 ? 'processing' : ''}`}
                  onClick={simulateCheckOut}
                  disabled={isProcessing2}
                >
                  {isProcessing2 ? (
                    <span className="button-loading">
                      <span className="spinner"></span>
                      Processing...
                    </span>
                  ) : 'Check Out'}
                </button>
              </td>
              <td>
                <div style={{ 
                  border: '1px dashed #ccc', 
                  padding: '2px',
                  display: 'inline-block',
                  background: isProcessing2 ? '#fff3cd' : '#f8d7da'
                }}>
                  Width: {isProcessing2 ? 'Processing State' : 'Normal State'}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <div style={{ marginTop: '20px', fontSize: '14px', color: '#666' }}>
          <h4>🎯 What to observe:</h4>
          <ul>
            <li>✅ Button width stays consistent when text changes</li>
            <li>✅ No layout shift or overflow when processing</li>
            <li>✅ Spinner animation works smoothly</li>
            <li>✅ Text remains centered in button</li>
          </ul>
        </div>
      </div>

      <div style={{ 
        marginTop: '20px', 
        padding: '15px', 
        background: '#e9ecef', 
        borderRadius: '8px',
        fontSize: '14px'
      }}>
        <h4>📱 Responsive Behavior:</h4>
        <ul>
          <li><strong>Desktop:</strong> min-width: 100px</li>
          <li><strong>Tablet (≤768px):</strong> min-width: 90px</li>
          <li><strong>Mobile (≤480px):</strong> min-width: 80px, stacked layout</li>
        </ul>
      </div>
    </div>
  );
};

export default ButtonWidthTest;