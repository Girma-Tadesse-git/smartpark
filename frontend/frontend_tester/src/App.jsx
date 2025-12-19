import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './App.css';
import Header from './components/Header';

// Import Authentication and Dashboard components
import Login from './components/Login';
import AdminDashboard from './components/AdminDashboard';
import AgentDashboard from './components/AgentDashboard';
import AboutUs from './components/AboutUs';
import OwnerLanding from './components/owner/OwnerLanding';
import OwnerFindParkingNearMe from './components/owner/OwnerFindParkingNearMe';
import ContactUs from './components/ContactUs';
import CustomerDashboard from './components/customer/CustomerDashboard';

// Import Owner Registration
import OwnerRegistration from './components/owner/OwnerRegistration';
import OwnerVerification from './components/owner/OwnerVerification';

// Import Parking components
import CreateParkingSlot from './components/parkingslot/CreateParkingSlot';
import AgentParkingSlots from './components/parkingslot/AgentParkingSlots';
import UpdateParkingSlot from './components/parkingslot/UpdateParkingSlot';
import AvailableParkingSlots from './components/parkingslot/AvailableParkingSlots';
import ParkingSlotManagement from './components/parkingslot/ParkingSlotManagement';
import ParkingAreaList from './components/parkingslot/ParkingAreaList';

// Import Reservation components
import MakeReservation from './components/reservation/MakeReservation';
import CustomerMakeReservation from './components/customer/CustomerMakeReservation';
import ReservationReport from './components/reservation/ReservationReport';
import ViewReservation from './components/reservation/ViewReservation';
import ErrorBoundary from './components/common/ErrorBoundary';

// Import Car components
import RegisterCar from './components/cars/RegisterCar';
import SearchCar from './components/cars/SearchCar';
import UpdateCar from './components/cars/UpdateCar';
import CarManagement from './components/cars/CarManagement';

// Import Slot components
import SlotManagement from './components/slots/SlotManagement';
import TotalSlots from './components/slots/TotalSlots';
//import CreateSlot from './components/slots/CreateSlot';
//import ListSlots from './components/slots/ListSlots';
//import UpdateSlot from './components/slots/UpdateSlot';
import AgentSlots from './components/slots/AgentSlots';
import RegisterSlot from './components/slots/RegisterSlot';

// Import Check-in components
import CheckInManagement from './components/checkins/CheckInManagement';
import CheckInOut from './components/checkins/CheckInOut';
import CheckInReport from './components/checkins/CheckInReport';

// Import Reports components
import Reports from './components/reports/Reports';

// Import Parking Price components
import ParkingPriceManagement from './components/ParkingPrice/ParkingPriceManagement';
import UpdatePrices from './components/ParkingPrice/UpdatePrices';
import ViewAgentPrices from './components/ParkingPrice/ViewAgentPrices';

// Import User Management components
import UserManagement from './components/users/UserManagement';
import CreateUser from './components/users/CreateUser';
import ListUsers from './components/users/ListUsers';
import ViewUser from './components/users/ViewUser';
import UpdateUser from './components/users/UpdateUser';
import UserStats from './components/users/UserStats';

// Import Admin components
import OverallCustomerActivityPage from './components/admin/OverallCustomerActivityPage';

// Import Parking Navigation component
// Removed ParkingNavigation import (file does not exist)
// Removed ParkingNavigation import (file does not exist)

// Import Owner Car Activity component
import OwnerCarActivity from './components/owner/OwnerCarActivity';

// Import Auth components
import ForgotPassword from './components/auth/ForgotPassword';
import ResetPassword from './components/auth/ResetPassword';

// Import Debug components
import ImageDebug from './components/debug/ImageDebug';

// Import NotFound component
import NotFound from './components/common/NotFound';

// Layout component with Header for consistent navigation
const Layout = () => {
  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
    </>
  );
};

// Auth guard component for protecting routes
// This component ensures users are authenticated and have the correct role
const RequireAuth = ({ children, allowedRole }) => {
  const userRole = localStorage.getItem('userRole');
  //const customerEmail = localStorage.getItem('customerEmail');
  
  
  
  // If not logged in as admin/agent, redirect to login
  if (allowedRole && !userRole) {
    return <Navigate to="/login" replace />;
  }
  
  // If role doesn't match allowed role and allowedRole is specified
  if (allowedRole && userRole !== allowedRole) {
    // Redirect to appropriate dashboard based on role
    return userRole === 'admin' ? 
      <Navigate to="/admin-dashboard" replace /> : 
      <Navigate to="/agent-dashboard" replace />;
  }
  
  // If authenticated and has correct role, render the content wrapped in Layout
  return <Layout>{children}</Layout>;
};

function App() {
  return (
    <Router>
      <Routes>
        {/* Root route - Redirect to login */}
        {/* This route redirects users to the login page when they visit the root URL */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        
        {/* Public routes */}
        <Route element={<Layout />}>
          <Route path="/owner-landing" element={<OwnerLanding />} />
          <Route path="/owner/verify" element={<OwnerVerification />} />
          <Route path="/owner/register" element={<OwnerRegistration />} />
          <Route path="/owner/car-activity" element={<OwnerCarActivity />} />
          <Route path="/find-parking-near-me" element={<OwnerFindParkingNearMe />} />
          <Route path="/about" element={<AboutUs />} />
          <Route path="/contact" element={<ContactUs />} />
          <Route path="/customer-dashboard" element={<CustomerDashboard />} />
    <Route path="/make-reservation" element={<MakeReservation />} />
    <Route path="/customer-make-reservation" element={<CustomerMakeReservation />} />
        </Route>
        {/* Closed Layout route for public pages */}
        
        {/* Authentication routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        
        {/* Debug routes - accessible without authentication
        <Route path="/debug/image" element={<ImageDebug />} /> */}
        
        {/* Protected routes for Admin */}
        <Route element={<RequireAuth allowedRole="admin" />}>
          <Route path="/admin-dashboard" element={<AdminDashboard />} />
          
          {/* Parking Management Routes */}
          <Route path="/parking">
            <Route index element={<ParkingSlotManagement />} />
            <Route path="list" element={<ParkingAreaList />} />
            <Route path="create" element={<CreateParkingSlot />} />
            <Route path="agent" element={<AgentParkingSlots />} />
            <Route path="update/:id" element={<UpdateParkingSlot />} />
            <Route path="available" element={<AvailableParkingSlots />} />
          </Route>
          
          {/* User Management Routes */}
          <Route path="/users" element={<UserManagement />}>
            <Route path="create" element={<CreateUser />} />
            <Route path="list" element={<ListUsers />} />
            <Route path="search" element={<ViewUser />} />
            <Route path="view" element={<ViewUser />} />
            <Route path="update" element={<UpdateUser />} />
            <Route path="stats" element={<UserStats />} />
            <Route path="customer-activity" element={<OverallCustomerActivityPage />} />
            <Route index element={<ListUsers />} />
          </Route>
        </Route>

        {/* Protected routes for Agent */}
        <Route element={<RequireAuth allowedRole="agent" />}>
          <Route path="/agent-dashboard" element={<AgentDashboard />} />
          
          {/* Car Management Routes */}
          <Route path="/cars" element={<CarManagement />}>
            <Route path="register" element={<RegisterCar />} />
            <Route path="search" element={<SearchCar />} />
            <Route path="update/:plateNumber" element={<UpdateCar />} />
            <Route index element={<SearchCar />} />
          </Route>
          
          {/* Reservation Management Routes */}
          <Route path="/reservations" element={<ViewReservation/>} />
             
          {/* Slot Management Routes */}
          <Route path="/slots" element={<SlotManagement />}>
            <Route path="total" element={<TotalSlots />} />
            <Route path="agent" element={<AgentSlots />} />
            <Route path="register" element={<RegisterSlot />} />
            <Route index element={<AgentSlots />} />
          </Route>
          
          {/* Parking Price Routes */}
          <Route path="/viewagentprice/*" element={<ViewAgentPrices />}>
            <Route path="update" element={<UpdatePrices />} />
          </Route>
          
          
          {/* Check-in Routes */}
          <Route path="/checkins" element={<CheckInOut />} />
          <Route path="/checkins/reports" element={<CheckInReport />} />
          
          {/* Reports Routes */}
          <Route path="/reports" element={<Reports />} />
        </Route>
        
        {/* 404 Not Found route */}
        {/* This route handles all unmatched URLs and shows a custom 404 page */}
        <Route path="*" element={<NotFound />} />
      </Routes>
      
      {/* Toast Container for notifications */}
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick={true}
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
    </Router>
  );
}

export default App;
