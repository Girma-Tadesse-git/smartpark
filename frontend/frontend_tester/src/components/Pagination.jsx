import React from 'react';
import './Pagination.css';

const Pagination = ({ 
  currentPage, 
  totalPages, 
  totalItems, 
  itemsPerPage, 
  onPageChange,
  showInfo = true,
  showSizeSelector = true,
  pageSizeOptions = [5, 10, 20, 50],
  onPageSizeChange
}) => {
  // Calculate display information
  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  // Generate page numbers to display
  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;
    
    if (totalPages <= maxVisiblePages) {
      // Show all pages if total pages is small
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Show pages around current page
      let startPage = Math.max(1, currentPage - 2);
      let endPage = Math.min(totalPages, currentPage + 2);
      
      // Adjust if we're near the beginning
      if (currentPage <= 3) {
        startPage = 1;
        endPage = Math.min(5, totalPages);
      }
      
      // Adjust if we're near the end
      if (currentPage >= totalPages - 2) {
        startPage = Math.max(totalPages - 4, 1);
        endPage = totalPages;
      }
      
      // Add first page and ellipsis if needed
      if (startPage > 1) {
        pages.push(1);
        if (startPage > 2) {
          pages.push('...');
        }
      }
      
      // Add visible pages
      for (let i = startPage; i <= endPage; i++) {
        pages.push(i);
      }
      
      // Add ellipsis and last page if needed
      if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
          pages.push('...');
        }
        pages.push(totalPages);
      }
    }
    
    return pages;
  };

  const handlePageClick = (page) => {
    if (page === '...' || page === currentPage) return;
    onPageChange(page);
  };

  const handlePrevious = () => {
    if (currentPage > 1) {
      onPageChange(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (currentPage < totalPages) {
      onPageChange(currentPage + 1);
    }
  };

  const handlePageSizeChange = (e) => {
    const newSize = parseInt(e.target.value);
    onPageSizeChange(newSize);
  };

  if (totalItems === 0) {
    return null;
  }

  return (
    <div className="pagination-container">
      {showInfo && (
        <div className="pagination-info">
          <span>
            Showing {startItem} to {endItem} of {totalItems} entries
          </span>
        </div>
      )}
      
      <div className="pagination-controls">
        <div className="pagination-nav">
          <button 
            className="pagination-btn pagination-prev"
            onClick={handlePrevious}
            disabled={currentPage === 1}
            title="Previous page"
          >
            ‹ Previous
          </button>
          
          <div className="pagination-pages">
            {getPageNumbers().map((page, index) => (
              <button
                key={index}
                className={`pagination-btn ${
                  page === currentPage ? 'pagination-current' : ''
                } ${page === '...' ? 'pagination-ellipsis' : ''}`}
                onClick={() => handlePageClick(page)}
                disabled={page === '...' || page === currentPage}
              >
                {page}
              </button>
            ))}
          </div>
          
          <button 
            className="pagination-btn pagination-next"
            onClick={handleNext}
            disabled={currentPage === totalPages}
            title="Next page"
          >
            Next ›
          </button>
        </div>

        {showSizeSelector && onPageSizeChange && (
          <div className="pagination-size-selector">
            <label htmlFor="page-size">Show:</label>
            <select 
              id="page-size"
              value={itemsPerPage} 
              onChange={handlePageSizeChange}
              className="pagination-size-select"
            >
              {pageSizeOptions.map(size => (
                <option key={size} value={size}>
                  {size} per page
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  );
};

export default Pagination;