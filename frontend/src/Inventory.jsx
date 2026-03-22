import React, { useState, useEffect } from 'react';
import { Plus, AlertCircle, Loader2, RefreshCw, X, Trash2 } from 'lucide-react';
import AddMedicationModal from './AddMedicationModal';

export default function Inventory() {
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [reorderModal, setReorderModal] = useState({ isOpen: false, medication: null, quantity: 0 });
  const [isReordering, setIsReordering] = useState(false);
  
  // NEW: Delete Modal State
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, medication: null });
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchMedications = () => {
    setLoading(true);
    fetch('http://127.0.0.1:8000/api/medications/')
      .then((response) => {
        if (!response.ok) throw new Error('Network response was not ok');
        return response.json();
      })
      .then((data) => {
        setMedications(data);
        setLoading(false);
      })
      .catch((error) => {
        setError(error.message);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchMedications();
  }, []);

  const openReorderModal = (med) => {
    setReorderModal({
      isOpen: true,
      medication: med,
      quantity: med.reorder_threshold
    });
  };

  const handleReorderSubmit = async (e) => {
    e.preventDefault();
    setIsReordering(true);
    
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/medications/${reorderModal.medication.id}/reorder?quantity=${reorderModal.quantity}`, {
        method: 'POST'
      });

      if (!response.ok) throw new Error('Failed to process reorder');
      
      setReorderModal({ isOpen: false, medication: null, quantity: 0 });
      alert(`Successfully added ${reorderModal.quantity} units to stock!`);
      fetchMedications(); 
      
    } catch (err) {
      alert(err.message);
    } finally {
      setIsReordering(false);
    }
  };

  // NEW: Open Delete Modal
  const confirmDelete = (med) => {
    setDeleteModal({ isOpen: true, medication: med });
  };

  // NEW: Execute Delete Action
  const executeDelete = async () => {
    if (!deleteModal.medication) return;
    
    setIsDeleting(true);
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/medications/${deleteModal.medication.id}`, {
        method: 'DELETE'
      });

      if (!response.ok) throw new Error('Failed to delete medication');
      
      // Close modal and refresh table
      setDeleteModal({ isOpen: false, medication: null });
      fetchMedications();
    } catch (err) {
      alert(err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div>
      <div className="dashboard-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="dashboard-title">Inventory Engine</h1>
          <p className="dashboard-subtitle">Manage medication catalog and reorder stock.</p>
        </div>
        <button className="btn-primary" onClick={() => setIsAddModalOpen(true)}>
          <Plus size={16} />
          <span>Add Medication</span>
        </button>
      </div>

      {error && (
        <div className="alert-error">
          <AlertCircle size={20} />
          <span>Failed to connect: {error}. Is your FastAPI server running?</span>
        </div>
      )}

      {loading && !error && (
        <div className="loading-state">
          <Loader2 className="spinner" size={24} />
          <span>Syncing with database...</span>
        </div>
      )}

      {!loading && !error && (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Medication Name</th>
                <th>Dosage Form</th>
                <th>Reorder Threshold</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {medications.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                    No medications found. Add some via the API!
                  </td>
                </tr>
              ) : (
                medications.map((med) => (
                  <tr key={med.id}>
                    <td style={{ color: 'var(--text-secondary)' }}>#{med.id}</td>
                    <td style={{ fontWeight: '500' }}>{med.name}</td>
                    <td>{med.dosage_form || '-'}</td>
                    <td>{med.reorder_threshold} units</td>
                    <td style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <button 
                        onClick={() => openReorderModal(med)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '6px',
                          backgroundColor: '#f3f4f6', color: '#374151', border: '1px solid #e5e7eb',
                          padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '500', transition: 'background-color 0.2s'
                        }}
                        onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#e5e7eb'}
                        onMouseOut={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                      >
                        <RefreshCw size={14} />
                        Reorder
                      </button>
                      
                      <button 
                        onClick={() => confirmDelete(med)}
                        title={`Delete ${med.name}`}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #f87171',
                          padding: '6px', borderRadius: '4px', cursor: 'pointer', transition: 'background-color 0.2s'
                        }}
                        onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#fca5a5'}
                        onMouseOut={(e) => e.currentTarget.style.backgroundColor = '#fee2e2'}
                      >
                        <X size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Medication Modal */}
      <AddMedicationModal 
        isOpen={isAddModalOpen} 
        onClose={() => setIsAddModalOpen(false)} 
        onSuccess={fetchMedications} 
      />

      {/* Reorder Popup Modal */}
      {reorderModal.isOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h2 className="modal-title">Restock {reorderModal.medication?.name}</h2>
              <button onClick={() => setReorderModal({ isOpen: false, medication: null, quantity: 0 })} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} color="var(--text-secondary)" />
              </button>
            </div>
            
            <form onSubmit={handleReorderSubmit}>
              <div className="modal-body">
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                  Enter the quantity to add to inventory. The default is set to your minimum threshold.
                </p>
                <div className="form-group">
                  <label className="form-label">Quantity to Add</label>
                  <input 
                    type="number" 
                    min="1"
                    className="form-control" 
                    value={reorderModal.quantity} 
                    onChange={(e) => setReorderModal({ ...reorderModal, quantity: parseInt(e.target.value) || 0 })}
                    required
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setReorderModal({ isOpen: false, medication: null, quantity: 0 })}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={isReordering}>
                  {isReordering ? 'Processing...' : 'Confirm Restock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NEW: Custom Delete Confirmation Modal */}
      {deleteModal.isOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '400px' }}>
            <div className="modal-header" style={{ borderBottomColor: '#fecaca' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Trash2 size={20} color="#dc2626" />
                <h2 className="modal-title" style={{ color: '#991b1b' }}>Confirm Deletion</h2>
              </div>
              <button onClick={() => setDeleteModal({ isOpen: false, medication: null })} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} color="var(--text-secondary)" />
              </button>
            </div>
            
            <div className="modal-body">
              <p style={{ fontSize: '0.875rem', color: 'var(--text-primary)', marginBottom: '8px', fontWeight: '500' }}>
                Are you sure you want to delete {deleteModal.medication?.name}?
              </p>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                This action cannot be undone. All inventory batches currently in stock for this medication will also be permanently removed from the database.
              </p>
            </div>

            <div className="modal-footer" style={{ backgroundColor: '#fef2f2', borderTopColor: '#fecaca' }}>
              <button 
                type="button" 
                className="btn-secondary" 
                onClick={() => setDeleteModal({ isOpen: false, medication: null })}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button 
                type="button" 
                onClick={executeDelete}
                disabled={isDeleting}
                style={{
                  backgroundColor: '#dc2626', color: 'white', border: 'none',
                  padding: '10px 16px', borderRadius: '6px', fontWeight: '500', fontSize: '0.875rem',
                  cursor: isDeleting ? 'not-allowed' : 'pointer', opacity: isDeleting ? 0.7 : 1
                }}
              >
                {isDeleting ? 'Deleting...' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}