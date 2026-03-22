import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, User, AlertCircle, Loader2, Activity, FileText } from 'lucide-react';

const COMMON_CONDITIONS = [
  "Hypertension (High BP)", 
  "Heart Disease", 
  "History of Stroke",
  "Diabetes Type I", 
  "Diabetes Type II", 
  "Thyroid Disorder",
  "Asthma", 
  "COPD",
  "GERD / Acid Reflux", 
  "Peptic Ulcers",
  "Epilepsy / Seizures", 
  "Depression / Anxiety",
  "Chronic Kidney Disease", 
  "Liver Disease", 
  "Arthritis"
];

export default function Patients() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Search & Display States
  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  
  // NEW: History States
  const [activeTab, setActiveTab] = useState('profile'); // 'profile' or 'history'
  const [patientHistory, setPatientHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState({
    id: null, name: '', age: '', gender: '', weight: '', height: '', 
    medical_history: [], allergies: '', profile_picture: ''
  });

  const fetchPatients = () => {
    setLoading(true);
    fetch('http://127.0.0.1:8000/api/patients/')
      .then(res => res.json())
      .then(data => {
        setPatients(data);
        setLoading(false);
      })
      .catch(err => console.error(err));
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  // NEW: Fetch history whenever a patient is selected
  useEffect(() => {
    if (selectedPatient) {
      setLoadingHistory(true);
      fetch(`http://127.0.0.1:8000/api/patients/${selectedPatient.id}/history`)
        .then(res => res.json())
        .then(data => {
          setPatientHistory(data);
          setLoadingHistory(false);
        })
        .catch(err => {
          console.error(err);
          setLoadingHistory(false);
        });
    }
  }, [selectedPatient]);

  const filteredPatients = searchQuery.trim() === "" 
    ? [] 
    : patients.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const handleSelectPatient = (patient) => {
    setSelectedPatient(patient);
    setSearchQuery("");
    setIsDropdownOpen(false);
    setActiveTab('profile'); // Always default back to profile view when opening a new patient
  };

  const openAddModal = () => {
    setIsEditing(false);
    setFormData({ id: null, name: '', age: '', gender: '', weight: '', height: '', medical_history: [], allergies: '', profile_picture: '' });
    setIsModalOpen(true);
  };

  const openEditModal = () => {
    setIsEditing(true);
    const historyArray = selectedPatient.medical_history ? selectedPatient.medical_history.split(', ') : [];
    setFormData({ ...selectedPatient, medical_history: historyArray });
    setIsModalOpen(true);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, profile_picture: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCheckboxChange = (condition) => {
    setFormData(prev => {
      const history = prev.medical_history.includes(condition)
        ? prev.medical_history.filter(c => c !== condition)
        : [...prev.medical_history, condition];
      return { ...prev, medical_history: history };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const payload = {
      ...formData,
      age: parseInt(formData.age),
      weight: formData.weight ? parseFloat(formData.weight) : null,
      height: formData.height ? parseFloat(formData.height) : null,
      medical_history: formData.medical_history.join(', ')
    };

    try {
      const url = isEditing 
        ? `http://127.0.0.1:8000/api/patients/${formData.id}` 
        : 'http://127.0.0.1:8000/api/patients/';
      
      const response = await fetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error("Failed to save patient");
      
      const savedPatient = await response.json();
      setSelectedPatient(savedPatient); 
      setIsModalOpen(false);
      fetchPatients();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div>
      <div className="dashboard-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="dashboard-title">Patient Directory</h1>
          <p className="dashboard-subtitle">Search, view, and manage patient clinical profiles.</p>
        </div>
        <button className="btn-primary" onClick={openAddModal}>
          <Plus size={16} />
          <span>Add Patient</span>
        </button>
      </div>

      <div className="search-bar-container">
        <div className="search-input-wrapper">
          <Search className="search-icon" size={20} />
          <input 
            type="text" 
            className="search-input" 
            placeholder="Search for a patient by name..." 
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsDropdownOpen(true);
            }}
            onFocus={() => setIsDropdownOpen(true)}
            onBlur={() => setTimeout(() => setIsDropdownOpen(false), 200)}
          />
          
          {isDropdownOpen && searchQuery.trim() !== "" && (
            <div className="search-dropdown">
              {filteredPatients.length > 0 ? (
                filteredPatients.map(p => (
                  <div key={p.id} className="dropdown-item" onClick={() => handleSelectPatient(p)}>
                    <span className="dropdown-name">{p.name}</span>
                    <span className="dropdown-meta">ID: #{p.id} | {p.age} yrs | {p.gender}</span>
                  </div>
                ))
              ) : (
                <div style={{ padding: '16px', color: 'var(--text-secondary)', textAlign: 'center', fontSize: '0.875rem' }}>
                  No patients found matching "{searchQuery}"
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {selectedPatient ? (
        <div className="profile-card" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* Top Section: Photo and Basic Info */}
          <div style={{ display: 'flex', gap: '32px', width: '100%', alignItems: 'flex-start' }}>
            <div>
              {selectedPatient.profile_picture ? (
                <img src={selectedPatient.profile_picture} alt="Profile" className="profile-picture" />
              ) : (
                <div className="profile-picture" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' }}>
                  <User size={48} color="#9ca3af" />
                </div>
              )}
            </div>
            
            <div style={{ flex: 1 }}>
              <div className="profile-header">
                <h2 style={{ fontSize: '1.5rem', fontWeight: '700' }}>
                  {selectedPatient.name} 
                  <span style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginLeft: '12px', fontWeight: '400' }}>
                    ID: #{selectedPatient.id}
                  </span>
                </h2>
                <button className="btn-secondary" onClick={openEditModal} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Edit2 size={16} /> Edit Profile
                </button>
              </div>

              {/* NEW: Navigation Tabs */}
              <div style={{ display: 'flex', gap: '16px', borderBottom: '1px solid var(--border-color)', marginBottom: '24px' }}>
                <button 
                  onClick={() => setActiveTab('profile')}
                  style={{
                    background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
                    fontWeight: activeTab === 'profile' ? '600' : '500',
                    color: activeTab === 'profile' ? 'var(--primary-color)' : 'var(--text-secondary)',
                    borderBottom: activeTab === 'profile' ? '2px solid var(--primary-color)' : '2px solid transparent',
                    display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s'
                  }}
                >
                  <FileText size={18} /> Clinical Details
                </button>
                <button 
                  onClick={() => setActiveTab('history')}
                  style={{
                    background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
                    fontWeight: activeTab === 'history' ? '600' : '500',
                    color: activeTab === 'history' ? 'var(--primary-color)' : 'var(--text-secondary)',
                    borderBottom: activeTab === 'history' ? '2px solid var(--primary-color)' : '2px solid transparent',
                    display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s'
                  }}
                >
                  <Activity size={18} /> Dispense Activity
                </button>
              </div>

              {/* TAB CONTENT: Clinical Details */}
              {activeTab === 'profile' && (
                <div>
                  <div className="profile-details-grid">
                    <div className="detail-item"><div className="label">Age</div><div className="value">{selectedPatient.age} years</div></div>
                    <div className="detail-item"><div className="label">Gender</div><div className="value">{selectedPatient.gender}</div></div>
                    <div className="detail-item"><div className="label">Weight</div><div className="value">{selectedPatient.weight ? `${selectedPatient.weight} kg` : '-'}</div></div>
                    <div className="detail-item"><div className="label">Height</div><div className="value">{selectedPatient.height ? `${selectedPatient.height} cm` : '-'}</div></div>
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <div className="detail-item label">Medical History</div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                      {selectedPatient.medical_history ? selectedPatient.medical_history.split(', ').map((item, idx) => (
                        <span key={idx} className="badge">{item}</span>
                      )) : <span style={{ color: 'var(--text-secondary)' }}>No history recorded.</span>}
                    </div>
                  </div>

                  <div>
                    <div className="detail-item label">Known Allergies</div>
                    <div className="value" style={{ color: selectedPatient.allergies ? '#dc2626' : 'var(--text-primary)' }}>
                      {selectedPatient.allergies || 'None recorded'}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB CONTENT: Activity History */}
              {activeTab === 'history' && (
                <div>
                  {loadingHistory ? (
                    <div className="loading-state"><Loader2 className="spinner" size={24} /></div>
                  ) : patientHistory.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                      No dispense history found for this patient.
                    </div>
                  ) : (
                    <div className="table-container" style={{ margin: 0, boxShadow: 'none', border: '1px solid var(--border-color)' }}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Medication</th>
                            <th>Batch ID</th>
                            <th>Qty Dispensed</th>
                            <th>Ref #</th>
                          </tr>
                        </thead>
                        <tbody>
                          {patientHistory.map((t) => (
                            <tr key={t.transaction_id}>
                              <td style={{ fontWeight: '500', color: 'var(--text-secondary)' }}>
                                {new Date(t.transaction_date).toLocaleDateString()}
                              </td>
                              <td style={{ fontWeight: '600' }}>{t.medication_name}</td>
                              <td style={{ fontSize: '0.875rem' }}>{t.batch_number}</td>
                              <td><span className="badge" style={{ backgroundColor: '#ecfdf5', color: '#065f46' }}>{t.quantity} units</span></td>
                              <td style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>TXN-{t.transaction_id}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </div>
      ) : (
        <div style={{ textAlign: 'center', padding: '64px', backgroundColor: 'var(--bg-surface)', borderRadius: '12px', border: '1px dashed var(--border-color)', color: 'var(--text-secondary)' }}>
          <User size={48} style={{ margin: '0 auto 16px auto', opacity: 0.5 }} />
          <p>Search for a patient above to view their clinical profile.</p>
        </div>
      )}

      {/* Add/Edit Modal Form */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h2 className="modal-title">{isEditing ? 'Edit Patient Profile' : 'Add New Patient'}</h2>
              <button onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><AlertCircle size={20} color="var(--text-secondary)" /></button>
            </div>
            
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                
                <div className="form-group">
                  <label className="form-label">Profile Picture (Optional)</label>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="form-control" style={{ padding: '8px' }} />
                  {formData.profile_picture && <img src={formData.profile_picture} alt="Preview" style={{ width: '64px', height: '64px', borderRadius: '50%', marginTop: '12px', objectFit: 'cover' }} />}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Full Name *</label>
                    <input type="text" className="form-control" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Age *</label>
                    <input type="number" className="form-control" value={formData.age} onChange={e => setFormData({...formData, age: e.target.value})} required />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Gender *</label>
                  <select className="form-control" value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value})} required>
                    <option value="">Select...</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Weight (kg) - Optional</label>
                    <input type="number" step="0.1" className="form-control" value={formData.weight || ''} onChange={e => setFormData({...formData, weight: e.target.value})} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Height (cm) - Optional</label>
                    <input type="number" step="0.1" className="form-control" value={formData.height || ''} onChange={e => setFormData({...formData, height: e.target.value})} />
                  </div>
                </div>

                <div className="form-group" style={{ marginTop: '16px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                  <label className="form-label">Past Medical History</label>
                  <div className="checkbox-grid">
                    {COMMON_CONDITIONS.map(condition => (
                      <label key={condition} className="checkbox-label">
                        <input 
                          type="checkbox" 
                          checked={formData.medical_history.includes(condition)}
                          onChange={() => handleCheckboxChange(condition)}
                        />
                        {condition}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="form-group" style={{ marginTop: '16px' }}>
                  <label className="form-label">Known Allergies</label>
                  <input type="text" className="form-control" placeholder="e.g. Penicillin, Peanuts" value={formData.allergies} onChange={e => setFormData({...formData, allergies: e.target.value})} />
                </div>

              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Patient</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}