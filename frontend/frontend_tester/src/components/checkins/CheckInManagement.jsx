import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import TodayCheckInsWidget from './TodayCheckInsWidget';
import CheckInSidebar from './CheckInSidebar';
import '../parkingslot/ParkingManagement.css';
import './CheckInManagement.css';

function CheckInManagement() {
  const [areas, setAreas] = useState([]);
  const [selectedArea, setSelectedArea] = useState(null);
  const [slots, setSlots] = useState([]);
  const [searchArea, setSearchArea] = useState('');
  const [searchPlate, setSearchPlate] = useState('');
  const [loadingAreas, setLoadingAreas] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [error, setError] = useState('');

  // Fetch parking areas on mount
  useEffect(() => {
    async function fetchAreas() {
      setLoadingAreas(true);
      setError('');
      try {
        const res = await window.api?.parkingSlotService?.getAgentParkingSlots?.(localStorage.getItem('UserEmail'));
        setAreas(res?.data?.parking_slots || []);
      } catch (err) {
        setError('Failed to load parking areas');
      } finally {
        setLoadingAreas(false);
      }
    }
    fetchAreas();
  }, []);

  // Fetch slots when area is selected
  useEffect(() => {
    if (!selectedArea) return setSlots([]);
    async function fetchSlots() {
      setLoadingSlots(true);
      setError('');
      try {
        const res = await window.api?.slotService?.getSlotsByParkingArea?.(selectedArea.id);
        setSlots(res?.data?.slots || []);
      } catch (err) {
        setError('Failed to load slots');
      } finally {
        setLoadingSlots(false);
      }
    }
    fetchSlots();
  }, [selectedArea]);

  // Filtered areas
  const filteredAreas = areas.filter(area =>
    area.city?.toLowerCase().includes(searchArea.toLowerCase()) ||
    area.sub_city?.toLowerCase().includes(searchArea.toLowerCase()) ||
    area.woreda?.toLowerCase().includes(searchArea.toLowerCase()) ||
    area.location_name?.toLowerCase().includes(searchArea.toLowerCase())
  );

  // Filtered slots by plate number
  const filteredSlots = slots.filter(slot =>
    !searchPlate || slot.current_car_plate?.toLowerCase().includes(searchPlate.toLowerCase())
  );

  return (
    <div className="checkin-management-container">
      <CheckInSidebar onToggle={toggleSidebar} />
      <h2>Parking Area Management</h2>
      <input
        type="text"
        placeholder="Search parking area..."
        value={searchArea}
        onChange={e => setSearchArea(e.target.value)}
        className="search-area-input"
      />
      {loadingAreas ? <div>Loading areas...</div> : null}
      {error && <div className="error-message">{error}</div>}
      <div className="area-list">
        {filteredAreas.map(area => (
          <button
            key={area.id}
            className={`area-btn${selectedArea?.id === area.id ? ' selected' : ''}`}
            onClick={() => setSelectedArea(area)}
          >
            {area.location_name} ({area.city}, {area.sub_city}, {area.woreda})
          </button>
        ))}
      </div>
      {selectedArea && (
        <>
          <h3>Slots in {selectedArea.location_name}</h3>
          <input
            type="text"
            placeholder="Filter slots by car plate number..."
            value={searchPlate}
            onChange={e => setSearchPlate(e.target.value)}
            className="search-plate-input"
          />
          {loadingSlots ? <div>Loading slots...</div> : null}
          <table className="slots-table">
            <thead>
              <tr>
                <th>Slot Number</th>
                <th>Status</th>
                <th>Current Car Plate</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSlots.map(slot => (
                <tr key={slot.id}>
                  <td>{slot.slot_number}</td>
                  <td>{slot.status}</td>
                  <td>{slot.current_car_plate || '-'}</td>
                  <td>
                    {/* Actions: Check In/Out, show modals, etc. To be implemented */}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

export default CheckInManagement;
