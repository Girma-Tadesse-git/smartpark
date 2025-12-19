import React, { useState, useEffect } from 'react';
import { Bar, Pie, Line } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, CategoryScale, LinearScale, BarElement, PointElement, LineElement, Title, Tooltip, Legend, TimeScale } from 'chart.js';
import 'chartjs-adapter-date-fns';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './CheckInReport.css';
import { parkingSlotService } from '../../services/api';

ChartJS.register(
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  TimeScale
);

function CheckInReport({ closeModal }) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [todayCheckIns, setTodayCheckIns] = useState(0);
  const [activeParkingArea, setActiveParkingArea] = useState(null);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview', 'revenue', 'trends'

  // Format date and time helpers
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatDateTime = (dateTimeString) => {
    if (!dateTimeString) return 'N/A';
    
    const date = new Date(dateTimeString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  // Fetch today's check-ins count
  useEffect(() => {
    const fetchTodayCheckIns = async () => {
      try {
        // Get user email from local storage
        const UserEmail = localStorage.getItem('UserEmail');
        
        if (!UserEmail) {
          console.error('User email not found. Please login again.');
          return;
        }
        
        const response = await parkingSlotService.getTodayCheckIns(UserEmail);
        setTodayCheckIns(response.data.check_ins);
      } catch (err) {
        console.error('Error fetching today\'s check-ins:', err);
      }
    };
    
    fetchTodayCheckIns();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!startDate || !endDate) {
      toast.error('Please select both start and end dates');
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      setActiveParkingArea(null);
      
      // Get user ID from local storage
      const UserEmail = localStorage.getItem('UserEmail');
      
      if (!UserEmail) {
        setError('User not found. Please login again.');
        setLoading(false);
        return;
      }
      
      // Format dates in YYYY-MM-DD format for the API
      const formattedStartDate = startDate; // already in YYYY-MM-DD format from input
      const formattedEndDate = endDate;
      
      // Call API to get report
      const response = await parkingSlotService.getCheckInReport(formattedStartDate, formattedEndDate, UserEmail);
      
      // Process the data to ensure all required properties exist
      const processedData = {
        ...response.data,
        overall_stats: {
          ...response.data.overall_stats,
          // Ensure revenue_collected exists, default to 0 if not
          revenue_collected: response.data.overall_stats.revenue_collected || 0
        },
        // Ensure daily_stats exists, default to empty array if not
        daily_stats: response.data.daily_stats || [],
        // Process parking areas to ensure they have revenue data
        parking_areas: (response.data.parking_areas || []).map(area => ({
          ...area,
          stats: {
            ...area.stats,
            // Ensure revenue exists, default to 0 if not
            revenue: area.stats.revenue || 0
          }
        }))
      };
      
      setReportData(processedData);
      
      // Show success notification
      toast.success('Report generated successfully!');
      
    } catch (err) {
      setError('Failed to generate report: ' + (err.response?.data?.message || err.message));
      
      // Show error notification
      toast.error('Failed to generate report: ' + (err.response?.data?.message || err.message));
      
    } finally {
      setLoading(false);
    }
  };

  const handleClearReport = () => {
    setReportData(null);
    setActiveParkingArea(null);
  };
  
  const viewParkingAreaDetails = (parkingArea) => {
    setActiveParkingArea(parkingArea);
  };
  
  const goBackToOverview = () => {
    setActiveParkingArea(null);
  };

  return (
    <div className="report-container">
      <div className="report-header">
        <h2>Check-In Reports</h2>
        <p>Track and analyze parking check-ins across your managed locations</p>
      </div>
      
      {/* Today's Check-ins Overview */}
      <div className="todays-checkins-card">
        <div className="card-icon">
          <span className="material-icons">today</span>
        </div>
        <div className="card-content">
          <h3>Today's Check-ins</h3>
          <div className="count-display">{todayCheckIns !== null ? todayCheckIns : 'Loading...'}</div>
        </div>
      </div>
      
      <div className="report-form-container">
        <h3 className="section-title">Date Range Report</h3>
        <form onSubmit={handleSubmit} className="report-form">
          <div className="form-group">
            <label htmlFor="startDate">Start Date:</label>
            <input
              type="date"
              id="startDate"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="date-input"
              max={endDate || undefined}
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="endDate">End Date:</label>
            <input
              type="date"
              id="endDate"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="date-input"
              min={startDate || undefined}
            />
          </div>
          
          <div className="form-actions">
            <button 
              type="submit" 
              className="generate-button"
              disabled={loading}
            >
              {loading ? 'Generating...' : 'Generate Report'}
            </button>
            
            {reportData && (
              <button 
                type="button" 
                className="clear-button"
                onClick={handleClearReport}
              >
                Clear Report
              </button>
            )}
          </div>
        </form>
      </div>
      
      {error && <div className="report-error">{error}</div>}
      
      {reportData && !activeParkingArea && (
        <div className="report-results">
          <div className="report-summary">
            <h3>Overall Report Summary</h3>
            <div className="period-banner">
              <span className="date-range">{formatDate(reportData.period.start_date)} - {formatDate(reportData.period.end_date)}</span>
            </div>
            
            <div className="report-tabs">
              <button 
                className={`tab-button ${activeTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                <span className="material-icons">dashboard</span> Overview
              </button>
              <button 
                className={`tab-button ${activeTab === 'revenue' ? 'active' : ''}`}
                onClick={() => setActiveTab('revenue')}
              >
                <span className="material-icons">payments</span> Revenue
              </button>
              <button 
                className={`tab-button ${activeTab === 'trends' ? 'active' : ''}`}
                onClick={() => setActiveTab('trends')}
              >
                <span className="material-icons">trending_up</span> Trends
              </button>
            </div>
            
            {activeTab === 'overview' && (
              <div className="summary-stats-grid">
                <div className="stat-card">
                  <div className="stat-icon"><span className="material-icons">location_on</span></div>
                  <div className="stat-content">
                    <div className="stat-value">{reportData.overall_stats.total_parking_areas}</div>
                    <div className="stat-label">Parking Areas</div>
                  </div>
                </div>
                
                <div className="stat-card">
                  <div className="stat-icon"><span className="material-icons">space_dashboard</span></div>
                  <div className="stat-content">
                    <div className="stat-value">{reportData.overall_stats.total_slots}</div>
                    <div className="stat-label">Total Slots</div>
                  </div>
                </div>
                
                <div className="stat-card">
                  <div className="stat-icon"><span className="material-icons">local_parking</span></div>
                  <div className="stat-content">
                    <div className="stat-value">{reportData.overall_stats.total_check_ins}</div>
                    <div className="stat-label">Total Check-ins</div>
                  </div>
                </div>
                
                <div className="stat-card">
                  <div className="stat-icon"><span className="material-icons">logout</span></div>
                  <div className="stat-content">
                    <div className="stat-value">{reportData.overall_stats.completed_check_outs}</div>
                    <div className="stat-label">Completed Check-outs</div>
                  </div>
                </div>
                
                <div className="stat-card">
                  <div className="stat-icon"><span className="material-icons">directions_car</span></div>
                  <div className="stat-content">
                    <div className="stat-value">{reportData.overall_stats.currently_parked}</div>
                    <div className="stat-label">Currently Parked</div>
                  </div>
                </div>
                
                <div className="stat-card">
                  <div className="stat-icon"><span className="material-icons">check_circle</span></div>
                  <div className="stat-content">
                    <div className="stat-value">{reportData.overall_stats.available_slots}</div>
                    <div className="stat-label">Available Slots</div>
                  </div>
                </div>
              </div>
            )}
            
            {activeTab === 'revenue' && (
              <div className="revenue-stats">
                <div className="revenue-summary">
                  <div className="large-stat-card">
                    <div className="stat-icon"><span className="material-icons">payments</span></div>
                    <div className="stat-content">
                      <div className="stat-value">${reportData.overall_stats.revenue_collected.toFixed(2)}</div>
                      <div className="stat-label">Total Revenue</div>
                    </div>
                  </div>
                  
                  <div className="revenue-per-area">
                    <h4>Revenue by Parking Area</h4>
                    <Bar
                      data={{
                        labels: reportData.parking_areas.map(area => area.location_name || `Area #${area.id}`),
                        datasets: [
                          {
                            label: 'Revenue ($)',
                            data: reportData.parking_areas.map(area => area.stats.revenue),
                            backgroundColor: '#4CAF50',
                            borderColor: '#388E3C',
                            borderWidth: 1
                          }
                        ]
                      }}
                      options={{
                        plugins: {
                          legend: {
                            display: false
                          },
                          tooltip: {
                            callbacks: {
                              label: function(context) {
                                return `Revenue: $${context.raw.toFixed(2)}`;
                              }
                            }
                          }
                        },
                        responsive: true,
                        maintainAspectRatio: false,
                        scales: {
                          y: {
                            beginAtZero: true,
                            title: {
                              display: true,
                              text: 'Revenue ($)'
                            }
                          }
                        }
                      }}
                      height={250}
                    />
                  </div>
                </div>
              </div>
            )}
            
            {activeTab === 'trends' && reportData.daily_stats && (
              <div className="trends-stats">
                <div className="daily-trend-chart">
                  <h4>Daily Check-in Activity</h4>
                  <Line
                    data={{
                      labels: reportData.daily_stats.map(day => day.date),
                      datasets: [
                        {
                          label: 'Check-ins',
                          data: reportData.daily_stats.map(day => day.check_ins),
                          borderColor: '#FF9800',
                          backgroundColor: 'rgba(255, 152, 0, 0.2)',
                          tension: 0.4,
                          fill: true
                        },
                        {
                          label: 'Check-outs',
                          data: reportData.daily_stats.map(day => day.check_outs),
                          borderColor: '#2196F3',
                          backgroundColor: 'rgba(33, 150, 243, 0.2)',
                          tension: 0.4,
                          fill: true
                        },
                        {
                          label: 'Revenue',
                          data: reportData.daily_stats.map(day => day.revenue),
                          borderColor: '#4CAF50',
                          backgroundColor: 'rgba(76, 175, 80, 0.2)',
                          tension: 0.4,
                          fill: true,
                          yAxisID: 'y1'
                        }
                      ]
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      scales: {
                        x: {
                          type: 'category',
                          title: {
                            display: true,
                            text: 'Date'
                          }
                        },
                        y: {
                          beginAtZero: true,
                          title: {
                            display: true,
                            text: 'Count'
                          },
                          position: 'left'
                        },
                        y1: {
                          beginAtZero: true,
                          title: {
                            display: true,
                            text: 'Revenue ($)'
                          },
                          position: 'right',
                          grid: {
                            drawOnChartArea: false
                          }
                        }
                      },
                      plugins: {
                        tooltip: {
                          callbacks: {
                            label: function(context) {
                              let label = context.dataset.label || '';
                              if (label) {
                                label += ': ';
                              }
                              if (context.dataset.label === 'Revenue') {
                                label += `$${context.raw.toFixed(2)}`;
                              } else {
                                label += context.raw;
                              }
                              return label;
                            }
                          }
                        }
                      }
                    }}
                    height={300}
                  />
                </div>
                
                {reportData.parking_areas && reportData.parking_areas.some(area => area.hourly_distribution) && (
                  <div className="hourly-distribution-chart">
                    <h4>Hourly Check-in Distribution</h4>
                    <Bar
                      data={{
                        labels: Array.from({length: 24}, (_, i) => `${i}:00`),
                        datasets: reportData.parking_areas
                          .filter(area => area.hourly_distribution)
                          .map((area, index) => ({
                            label: area.location_name || `Area #${area.id}`,
                            data: Array.from({length: 24}, (_, hour) => {
                              const hourData = area.hourly_distribution.find(h => h.hour === hour);
                              return hourData ? hourData.count : 0;
                            }),
                            backgroundColor: [
                              '#4CAF50', '#2196F3', '#FF9800', '#9C27B0', '#E91E63',
                              '#00BCD4', '#FFEB3B', '#795548', '#607D8B', '#3F51B5'
                            ][index % 10],
                            borderColor: [
                              '#388E3C', '#1976D2', '#F57C00', '#7B1FA2', '#C2185B',
                              '#0097A7', '#FBC02D', '#5D4037', '#455A64', '#303F9F'
                            ][index % 10],
                            borderWidth: 1
                          }))
                      }}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        scales: {
                          x: {
                            title: {
                              display: true,
                              text: 'Hour of Day'
                            }
                          },
                          y: {
                            beginAtZero: true,
                            title: {
                              display: true,
                              text: 'Number of Check-ins'
                            }
                          }
                        },
                        plugins: {
                          tooltip: {
                            callbacks: {
                              title: function(context) {
                                return `Hour: ${context[0].label}`;
                              }
                            }
                          }
                        }
                      }}
                      height={300}
                    />
                  </div>
                )}
              </div>
            )}
            
            {/* Charts Section */}
            <div className="charts-container">
              <div className="chart-wrapper">
                <h4>Check-in Status Distribution</h4>
                <Pie 
                  data={{
                    labels: ['Currently Parked', 'Completed Check-outs'],
                    datasets: [
                      {
                        data: [
                          reportData.overall_stats.currently_parked,
                          reportData.overall_stats.completed_check_outs
                        ],
                        backgroundColor: ['#4CAF50', '#2196F3'],
                        hoverBackgroundColor: ['#388E3C', '#1976D2'],
                        borderWidth: 1
                      }
                    ]
                  }}
                  options={{
                    plugins: {
                      legend: {
                        position: 'bottom'
                      },
                      tooltip: {
                        callbacks: {
                          label: function(context) {
                            const total = reportData.overall_stats.currently_parked + reportData.overall_stats.completed_check_outs;
                            const percentage = Math.round((context.raw / total) * 100);
                            return `${context.label}: ${context.raw} (${percentage}%)`;
                          }
                        }
                      }
                    },
                    responsive: true,
                    maintainAspectRatio: false
                  }}
                  height={200}
                />
              </div>
              
              {reportData.parking_areas && reportData.parking_areas.length > 0 && (
                <div className="chart-wrapper">
                  <h4>Check-ins by Parking Area</h4>
                  <Bar
                    data={{
                      labels: reportData.parking_areas.map(area => area.location_name || `Area #${area.id}`),
                      datasets: [
                        {
                          label: 'Check-ins',
                          data: reportData.parking_areas.map(area => area.stats.check_ins_during_period),
                          backgroundColor: '#FF9800',
                          borderColor: '#F57C00',
                          borderWidth: 1
                        },
                        {
                          label: 'Check-outs',
                          data: reportData.parking_areas.map(area => area.stats.completed_check_outs),
                          backgroundColor: '#2196F3',
                          borderColor: '#1976D2',
                          borderWidth: 1
                        }
                      ]
                    }}
                    options={{
                      plugins: {
                        legend: {
                          position: 'top'
                        },
                        tooltip: {
                          callbacks: {
                            label: function(context) {
                              return `${context.dataset.label}: ${context.raw}`;
                            }
                          }
                        }
                      },
                      responsive: true,
                      maintainAspectRatio: false,
                      scales: {
                        y: {
                          beginAtZero: true,
                          title: {
                            display: true,
                            text: 'Count'
                          }
                        },
                        x: {
                          title: {
                            display: true,
                            text: 'Parking Areas'
                          }
                        }
                      }
                    }}
                    height={250}
                  />
                </div>
              )}
            </div>
          </div>
          
          {reportData.parking_areas && reportData.parking_areas.length > 0 ? (
            <div className="parking-areas-section">
              <h3>Parking Areas</h3>
              <div className="parking-areas-grid">
                {reportData.parking_areas.map((area, index) => (
                  <div key={index} className="parking-area-card" onClick={() => viewParkingAreaDetails(area)}>
                    <div className="area-header">
                      <h4>{area.location_name || `Parking Area #${area.id}`}</h4>
                      <div className="area-location">{area.city}{area.sub_city ? `, ${area.sub_city}` : ''}</div>
                    </div>
                    <div className="area-stats">
                      <div className="area-stat">
                        <span className="stat-label">Slots:</span>
                        <span className="stat-value">{area.stats.total_slots}</span>
                      </div>
                      <div className="area-stat">
                        <span className="stat-label">Check-ins:</span>
                        <span className="stat-value">{area.stats.check_ins_during_period}</span>
                      </div>
                      <div className="area-stat">
                        <span className="stat-label">Currently Parked:</span>
                        <span className="stat-value">{area.stats.currently_parked}</span>
                      </div>
                    </div>
                    <div className="view-details">View Details →</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="no-data-message">
              <div className="message-icon"><span className="material-icons">info</span></div>
              <p>No parking areas found for this agent.</p>
            </div>
          )}
        </div>
      )}
      
      {reportData && activeParkingArea && (
        <div className="parking-area-details">
          <button className="back-to-overview" onClick={goBackToOverview}>
            <span className="material-icons">arrow_back</span> Back to Overview
          </button>
          
          <div className="area-detail-header">
            <h3>{activeParkingArea.location_name || `Parking Area #${activeParkingArea.id}`}</h3>
            <div className="area-location-detail">{activeParkingArea.city}{activeParkingArea.sub_city ? `, ${activeParkingArea.sub_city}` : ''}{activeParkingArea.woreda ? ` - Woreda ${activeParkingArea.woreda}` : ''}</div>
          </div>
          
          <div className="area-stats-container">
            <div className="stat-detail-card">
              <div className="stat-detail-label">Total Slots</div>
              <div className="stat-detail-value">{activeParkingArea.stats.total_slots}</div>
            </div>
            <div className="stat-detail-card">
              <div className="stat-detail-label">Available</div>
              <div className="stat-detail-value">{activeParkingArea.stats.available_slots}</div>
            </div>
            <div className="stat-detail-card">
              <div className="stat-detail-label">Occupied</div>
              <div className="stat-detail-value">{activeParkingArea.stats.occupied_slots}</div>
            </div>
            <div className="stat-detail-card">
              <div className="stat-detail-label">Check-ins</div>
              <div className="stat-detail-value">{activeParkingArea.stats.check_ins_during_period}</div>
            </div>
            <div className="stat-detail-card">
              <div className="stat-detail-label">Check-outs</div>
              <div className="stat-detail-value">{activeParkingArea.stats.completed_check_outs}</div>
            </div>
          </div>
          
          {/* Area Charts */}
          <div className="area-charts-container">
            <div className="chart-wrapper">
              <h4>Slot Utilization</h4>
              <Pie 
                data={{
                  labels: ['Occupied', 'Available'],
                  datasets: [
                    {
                      data: [
                        activeParkingArea.stats.occupied_slots,
                        activeParkingArea.stats.available_slots
                      ],
                      backgroundColor: ['#F44336', '#4CAF50'],
                      hoverBackgroundColor: ['#D32F2F', '#388E3C'],
                      borderWidth: 1
                    }
                  ]
                }}
                options={{
                  plugins: {
                    legend: {
                      position: 'bottom'
                    },
                    tooltip: {
                      callbacks: {
                        label: function(context) {
                          const total = activeParkingArea.stats.total_slots;
                          const percentage = Math.round((context.raw / total) * 100);
                          return `${context.label}: ${context.raw} (${percentage}%)`;
                        }
                      }
                    }
                  },
                  responsive: true,
                  maintainAspectRatio: false
                }}
                height={200}
              />
            </div>
            
            {activeParkingArea.check_ins && activeParkingArea.check_ins.length > 0 && (
              <div className="chart-wrapper">
                <h4>Check-in Activity</h4>
                <Bar
                  data={{
                    labels: ['Check-ins', 'Check-outs', 'Currently Parked'],
                    datasets: [
                      {
                        label: 'Count',
                        data: [
                          activeParkingArea.stats.check_ins_during_period,
                          activeParkingArea.stats.completed_check_outs,
                          activeParkingArea.stats.currently_parked
                        ],
                        backgroundColor: ['#FF9800', '#2196F3', '#4CAF50'],
                        borderColor: ['#F57C00', '#1976D2', '#388E3C'],
                        borderWidth: 1
                      }
                    ]
                  }}
                  options={{
                    plugins: {
                      legend: {
                        display: false
                      }
                    },
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                      y: {
                        beginAtZero: true,
                        title: {
                          display: true,
                          text: 'Count'
                        }
                      }
                    }
                  }}
                  height={200}
                />
              </div>
            )}
          </div>
          
          {activeParkingArea.check_ins && activeParkingArea.check_ins.length > 0 ? (
            <div className="checkins-detail-section">
              <h4>Check-in Records</h4>
              <div className="details-table-container">
                <table className="details-table">
                  <thead>
                    <tr>
                      <th>Car Plate</th>
                      <th>Slot</th>
                      <th>Check-in Time</th>
                      <th>Check-out Time</th>
                      <th>Duration</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeParkingArea.check_ins.map((checkin, index) => (
                      <tr key={index} className={checkin.status === 'checked_out' ? 'completed-row' : 'active-row'}>
                        <td className="plate-cell">{checkin.car_plate}</td>
                        <td>{checkin.slot_number || `#${checkin.id}`}</td>
                        <td>{formatDateTime(checkin.check_in_time)}</td>
                        <td>{formatDateTime(checkin.check_out_time)}</td>
                        <td>{checkin.duration}</td>
                        <td>
                          <span className={`status-badge ${checkin.status}`}>
                            {checkin.status === 'checked_out' ? 'Checked Out' : 'Parked'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="no-checkins-message">
              <p>No check-in records found for this parking area during the selected period.</p>
            </div>
          )}
        </div>
      )}
      
      {/* Toast Container */}
      <ToastContainer
        position="top-right"
        autoClose={4000}
        hideProgressBar={false}
        newestOnTop={true}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="colored"
        toastClassName="custom-toast"
        bodyClassName="custom-toast-body"
        progressClassName="custom-toast-progress"
      />
    </div>
  );
}

export default CheckInReport;