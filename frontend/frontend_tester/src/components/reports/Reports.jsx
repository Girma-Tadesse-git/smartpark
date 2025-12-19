import React, { useState } from 'react';
import Agentsidebar from '../Agentsidebar';
import ReservationReport from './ReservationReport';
import CheckInReport from './CheckInReport';
import PaymentReport from './PaymentReport';
import './Reports.css';

// Main Reports Component
const Reports = () => {
  const [activeTab, setActiveTab] = useState('reservation');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  // Toggle sidebar
  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };
  
  // Render the active tab content
  const renderReportContent = () => {
    switch (activeTab) {
      case 'reservation':
        return <ReservationReport />;
      case 'checkin':
        return <CheckInReport />;
      case 'payment':
        return <PaymentReport />;
      default:
        return <ReservationReport />;
    }
  };

  return (
    <div className="app-container">
      <Agentsidebar sidebarOpen={sidebarOpen} toggleSidebar={toggleSidebar} />
      
      <div className={`main-content ${sidebarOpen ? 'shifted' : ''}`}>
        <div className="reports-container">
          <h2 className="reports-title">Reports</h2>
          
          {/* Navigation Tabs */}
          <div className="reports-nav" data-active={activeTab}>
            <button 
              className={`nav-btn ${activeTab === 'reservation' ? 'active' : ''}`}
              onClick={() => setActiveTab('reservation')}
            >
              <i className="fas fa-calendar-check"></i>
              Reservation Report
            </button>
            <button 
              className={`nav-btn ${activeTab === 'checkin' ? 'active' : ''}`}
              onClick={() => setActiveTab('checkin')}
            >
              <i className="fas fa-car"></i>
              Check-in Report
            </button>
            <button 
              className={`nav-btn ${activeTab === 'payment' ? 'active' : ''}`}
              onClick={() => setActiveTab('payment')}
            >
              <i className="fas ">ETB </i>
              Payment Report
            </button>
          </div>
          
          {/* Active Tab Content */}
          <div className="report-content">
            {renderReportContent()}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Reports;