import React, { useState } from 'react';
import CustomerSidebar from './CustomerSidebar';
import CustomerReservationForm from './CustomerReservationForm';
import ErrorBoundary from '../common/ErrorBoundary';
import './CustomerMakeReservation.css';

const CustomerMakeReservation = () => {
  const [activeTab, setActiveTab] = useState('reservation');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className={`customer-make-reservation ${sidebarOpen ? 'with-sidebar' : ''}`}>
      <CustomerSidebar activeTab={activeTab} setActiveTab={setActiveTab} onToggle={setSidebarOpen} />
      <main className={`customer-main ${sidebarOpen ? 'with-sidebar' : ''}`}>
        <ErrorBoundary>
          <CustomerReservationForm />
        </ErrorBoundary>
      </main>
    </div>
  );
};

export default CustomerMakeReservation;
