import React, { useState } from 'react';
import { FaEdit, FaTrash, FaEye } from 'react-icons/fa';
import { toast } from 'react-toastify';
import { userService } from '../../services/api';

const UserRow = ({ user, onUserDelete, onEditUser }) => {
  const [isLoading, setIsLoading] = useState(false);

  const statusBadgeActive = {
    backgroundColor: '#e6f7e6',
    color: '#2e7d32',
    borderRadius: '20px',
    padding: '5px 15px',
    textAlign: 'center'
  };

  const statusBadgeInactive = {
    backgroundColor: '#ffebee',
    color: '#c62828',
    borderRadius: '20px',
    padding: '5px 15px',
    textAlign: 'center'
  };

  const handleEdit = () => {
    if (onEditUser) {
      onEditUser(user);
    }
  };

  

  return (
    <tr className="user-row">
      <td>{user.user_code}</td>
      <td>{user.name}</td>
      <td>{user.email}</td>
      <td>{user.role}</td>
      <td>{user.phone || 'N/A'}</td>
      <td>
        <span style={user.status === 'active' ? statusBadgeActive : statusBadgeInactive}>
          {user.status}
        </span>
      </td>
      <td>
        <div className="row-actions">
          <button
            className="edit-btn"
            onClick={handleEdit}
            title="Edit User"
            disabled={isLoading}
          >
            <FaEdit /> Edit
          </button>
          
        </div>
      </td>
    </tr>
  );
};

export default UserRow;