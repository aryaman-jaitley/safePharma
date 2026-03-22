import React, { useState } from 'react';
import { X } from 'lucide-react';

export default function AddMedicationModal({ isOpen, onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    dosage_form: '',
    interaction_class: '',
    reorder_threshold: 20
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      // Ensure the threshold is sent to the backend as a number, not a string
      [name]: name === 'reorder_threshold' ? parseInt(value) || 0 : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch('http://127.0.0.1:8000/api/medications/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error('Failed to save medication');
      }

      // Clear the form and close the modal on success
      setFormData({ name: '', dosage_form: '', interaction_class: '', reorder_threshold: 20 });
      onSuccess(); 
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title">Add New Medication</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={20} color="var(--text-secondary)" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert-error" style={{ marginBottom: '16px', padding: '12px' }}>{error}</div>}
            
            <div className="form-group">
              <label className="form-label">Medication Name *</label>
              <input 
                type="text" 
                name="name" 
                required 
                className="form-control" 
                value={formData.name} 
                onChange={handleChange}
                placeholder="e.g. Ibuprofen"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Dosage Form</label>
              <input 
                type="text" 
                name="dosage_form" 
                className="form-control" 
                value={formData.dosage_form} 
                onChange={handleChange}
                placeholder="e.g. Tablet, Liquid"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Interaction Class</label>
              <input 
                type="text" 
                name="interaction_class" 
                className="form-control" 
                value={formData.interaction_class} 
                onChange={handleChange}
                placeholder="e.g. NSAID"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Auto-Restock Threshold</label>
              <input 
                type="number" 
                name="reorder_threshold" 
                min="0"
                className="form-control" 
                value={formData.reorder_threshold} 
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Medication'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}