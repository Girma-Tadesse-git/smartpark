import React, { useState, useEffect } from 'react';
import { userService } from '../../services/api';
import { FaSearch, FaPlus, FaChartBar, FaSyncAlt, FaEdit } from 'react-icons/fa';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Modal from '../Modal';
import './UserStyles.css';
import CreateUser from './CreateUser';
import CreateUserModal from './CreateUserModal';
import UpdateUser from './UpdateUser';
import UpdateUserModal from './UpdateUserModal';
import UserStats from './UserStats';
import UserRow from './UserRow';

const ListUsers = () => {
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [usersPerPage] = useState(5);

  const [modal, setModal] = useState({
    show: false,
    type: '',
    data: null
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    const results = users.filter(user =>
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.user_code.toUpperCase().includes(searchTerm.toUpperCase()) ||
      user.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (user.phone && user.phone.toLowerCase().includes(searchTerm.toLowerCase()))
    );
    setFilteredUsers(results);
    setCurrentPage(1); // Reset to first page when search changes
  }, [searchTerm, users]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await userService.getUsers();
      setUsers(response.data);
      setFilteredUsers(response.data);
      setCurrentPage(1); // Reset to first page when data is refreshed
      setLoading(false);
    } catch (error) {
      console.error('Error fetching users:', error);
      setError('Failed to load users');
      setLoading(false);
      toast.error('Failed to load users. Please try again later.');
    }
  };

  const handleUserUpdate = (updatedUser) => {
    const updatedUsers = users.map(user => 
      user.id === updatedUser.id ? updatedUser : user
    );
    setUsers(updatedUsers);
    setFilteredUsers(updatedUsers.filter(user =>
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.user_code.toUpperCase().includes(searchTerm.toUpperCase()) ||
      user.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (user.phone && user.phone.toLowerCase().includes(searchTerm.toLowerCase()))
    ));
  };

  const handleUserDelete = (userId) => {
    const updatedUsers = users.filter(user => user.id !== userId);
    setUsers(updatedUsers);
    setFilteredUsers(updatedUsers.filter(user =>
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.user_code.toUpperCase().includes(searchTerm.toUpperCase()) ||
      user.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (user.phone && user.phone.toLowerCase().includes(searchTerm.toLowerCase()))
    ));
  };

  const handleUserCreate = (newUser) => {
    if (newUser) {
      const updatedUsers = [...users, newUser];
      setUsers(updatedUsers);
      setFilteredUsers(updatedUsers.filter(user =>
        user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.user_code.toUpperCase().includes(searchTerm.toUpperCase()) ||
        user.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (user.phone && user.phone.toLowerCase().includes(searchTerm.toLowerCase()))
      ));
    } else {
      // If no user data provided, refresh the list
      fetchUsers();
    }
  };

  const handleEditUser = (user) => {
    // If user is a string (email), find the full user object
    const userToEdit = typeof user === 'string' 
      ? users.find(u => u.email === user) 
      : user;
      
    setModal({
      show: true,
      type: 'edit',
      data: userToEdit
    });
  };

  const handleCreateUser = () => {
    setModal({
      show: true,
      type: 'create',
      data: null
    });
  };

  

  const closeModal = () => {
    setModal({
      show: false,
      type: '',
      data: null
    });
  };



  const renderModalContent = () => {
    if (!modal.show) return null;
    
    switch (modal.type) {
      case 'create':
        return (
          <CreateUserModal 
            onUserCreated={(newUser) => {
              handleUserCreate(newUser);
              closeModal();
            }}
            onClose={closeModal}
          />
        );
      case 'edit':
        return (
          <UpdateUserModal 
            user={modal.data}
            onSuccess={(updatedUser) => {
              handleUserUpdate(updatedUser);
              closeModal();
            }}
            onClose={closeModal}
          />
        );
      case 'stats':
        return (
          <UserStats 
            users={modal.data}
            onClose={closeModal}
          />
        );
      default:
        return null;
    }
  };
  // Pagination calculations
  const indexOfLastUser = currentPage * usersPerPage;
  const indexOfFirstUser = indexOfLastUser - usersPerPage;
  const currentUsers = filteredUsers.slice(indexOfFirstUser, indexOfLastUser);
  const totalPages = Math.ceil(filteredUsers.length / usersPerPage);

  // Pagination handlers
  const handlePageChange = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  // Pagination component
  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const pageNumbers = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pageNumbers.push(i);
    }

    return (
      <div className="pagination-container">
        <div className="pagination-info">
          Showing {indexOfFirstUser + 1}-{Math.min(indexOfLastUser, filteredUsers.length)} of {filteredUsers.length} users
        </div>
        <div className="pagination">
          <button 
            className="pagination-btn"
            onClick={handlePrevPage}
            disabled={currentPage === 1}
          >
            Previous
          </button>
          
          {startPage > 1 && (
            <>
              <button 
                className="pagination-btn"
                onClick={() => handlePageChange(1)}
              >
                1
              </button>
              {startPage > 2 && <span className="pagination-ellipsis">...</span>}
            </>
          )}
          
          {pageNumbers.map(number => (
            <button
              key={number}
              className={`pagination-btn ${currentPage === number ? 'active' : ''}`}
              onClick={() => handlePageChange(number)}
            >
              {number}
            </button>
          ))}
          
          {endPage < totalPages && (
            <>
              {endPage < totalPages - 1 && <span className="pagination-ellipsis">...</span>}
              <button 
                className="pagination-btn"
                onClick={() => handlePageChange(totalPages)}
              >
                {totalPages}
              </button>
            </>
          )}
          
          <button 
            className="pagination-btn"
            onClick={handleNextPage}
            disabled={currentPage === totalPages}
          >
            Next
          </button>
        </div>
      </div>
    );
  };

const statusBadgeActive = {
  backgroundColor: '#e6f7e6',
  color: '#2e7d32',
  borderRadius: '20px',
  padding: '5px 15px', textAlign: 'center'
}

const statusBadgeInactive = {
  backgroundColor: '#ffebee',
  color: '#c62828',  
  borderRadius: '20px',
  padding: '5px 15px', textAlign: 'center'
}
  return (
    <div className="user-component">
      <div className="user-header">
        <div className="header-left">
         
        </div>
        
        <h2>User Management {filteredUsers.length > 0 && `(${filteredUsers.length} ${filteredUsers.length === 1 ? 'user' : 'users'})`}</h2>
        
        <div className="header-right">
        <button 
          className="refresh-btn"
          onClick={fetchUsers}
          disabled={loading}
        >
          <FaSyncAlt className={`btn-icon ${loading ? 'spin' : ''}`} />
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
        
      </div>
      </div>
      
      <div className="user-controls">
        <div className="search-container">
          <input
            type="text"
            placeholder="Search users..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
            style={{paddingLeft: '50px'}}
          />
          {!searchTerm &&""}
        </div>
        <button 
          className="create-btnu"
          onClick={handleCreateUser}
        >
          <FaPlus className="btn-icon" />
          Create User
        </button>
       
      </div>
      

      
      {loading && <div className="loading">Loading users...</div>}
      
      {error && !loading && <div className="error-message">{error}</div>}
      
      {!loading && !error && filteredUsers.length === 0 && (
        <div className="empty-message">
          {searchTerm ? 'No matching users found' : 'No users found'}
        </div>
      )}
      
      {!loading && !error && filteredUsers.length > 0 && (
        <>
          <div className="table-container">
            <table className="users-table">
              <thead>
                <tr>
                  <th>User Code</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {currentUsers.map(user => (
                  <UserRow
                    key={user.id}
                    user={user}
                    onUserUpdate={handleUserUpdate}
                    onUserDelete={handleUserDelete}
                    onEditUser={handleEditUser}
                  />
                ))}
              </tbody>
            </table>
          </div>
          
          {/* Pagination */}
          {renderPagination()}
        </>
      )}

      {/* Modal will only render when modal.show is true */}
      {modal.show && (
        <Modal show={modal.show} onClose={closeModal}>
          {renderModalContent()}
        </Modal>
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
};

export default ListUsers;