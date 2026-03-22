import React, { useState, useEffect } from 'react';
import { ShoppingCart, CheckCircle, AlertCircle, ShieldAlert, ShieldCheck, Loader2 } from 'lucide-react';

export default function Dispense() {
  const [patients, setPatients] = useState([]);
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Form State
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedMedicationId, setSelectedMedicationId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });

  // Safety Engine States
  const [safetyAlerts, setSafetyAlerts] = useState([]);
  const [overrideSafety, setOverrideSafety] = useState(false);
  const [checkingSafety, setCheckingSafety] = useState(false);
  const [safetyChecked, setSafetyChecked] = useState(false); // Tracks if a check just finished

  useEffect(() => {
    Promise.all([
      fetch('http://127.0.0.1:8000/api/patients/').then(res => res.json()),
      fetch('http://127.0.0.1:8000/api/dispense/stock').then(res => res.json())
    ])
    .then(([patientsData, stockData]) => {
      setPatients(patientsData);
      setStock(stockData);
      setLoading(false);
    })
    .catch(err => {
      console.error(err);
      setStatusMessage({ type: 'error', text: 'Failed to connect to server.' });
      setLoading(false);
    });
  }, []);

  // Automatically trigger safety check when patient AND med are selected
  useEffect(() => {
    if (selectedPatientId && selectedMedicationId) {
      setCheckingSafety(true);
      setSafetyChecked(false);
      setSafetyAlerts([]);
      setOverrideSafety(false);

      console.log(`Sending Safety Check -> Patient ID: ${selectedPatientId}, Med ID: ${selectedMedicationId}`);

      fetch('http://127.0.0.1:8000/api/dispense/check-safety', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: parseInt(selectedPatientId),
          medication_id: parseInt(selectedMedicationId)
        })
      })
      .then(res => res.json())
      .then(data => {
        console.log("Safety Engine Response:", data);
        if (!data.safe && data.warnings && data.warnings.length > 0) {
          setSafetyAlerts(data.warnings);
        }
        setCheckingSafety(false);
        setSafetyChecked(true);
      })
      .catch(err => {
        console.error("Safety check API failed:", err);
        setCheckingSafety(false);
      });
    } else {
      setSafetyAlerts([]);
      setSafetyChecked(false);
    }
  }, [selectedPatientId, selectedMedicationId]);

  const handleCheckout = async (e) => {
    e.preventDefault();
    setStatusMessage({ type: '', text: '' });

    if (safetyAlerts.length > 0 && !overrideSafety) {
      setStatusMessage({ type: 'error', text: 'You must acknowledge the clinical warnings before dispensing.' });
      return;
    }

    if (!selectedPatientId || !selectedMedicationId || !quantity || quantity <= 0) {
      setStatusMessage({ type: 'error', text: 'Please fill out all fields correctly.' });
      return;
    }

    const selectedMed = stock.find(m => m.medication_id === parseInt(selectedMedicationId));
    if (selectedMed && parseInt(quantity) > selectedMed.quantity_available) {
      setStatusMessage({ type: 'error', text: `Not enough stock. Only ${selectedMed.quantity_available} units available.` });
      return;
    }

    const transactionData = {
      patient_id: parseInt(selectedPatientId),
      medication_id: parseInt(selectedMedicationId),
      quantity_dispensed: parseInt(quantity),
      user_id: 1 
    };

    try {
      const response = await fetch('http://127.0.0.1:8000/api/transactions/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(transactionData)
      });

      if (!response.ok) {
        const errData = await response.json();
        let errorMsg = 'Transaction failed';
        if (Array.isArray(errData.detail)) errorMsg = "Data Error: " + errData.detail.map(err => err.msg).join(', ');
        else if (errData.detail) errorMsg = errData.detail;
        throw new Error(errorMsg);
      }

      setStatusMessage({ type: 'success', text: 'Prescription dispensed successfully! Stock auto-deducted (FEFO).' });
      setQuantity("");
      setSelectedMedicationId(""); 
      setSafetyAlerts([]);
      setSafetyChecked(false);
      setOverrideSafety(false);
      
      const updatedStock = await fetch('http://127.0.0.1:8000/api/dispense/stock').then(res => res.json());
      setStock(updatedStock);

    } catch (err) {
      setStatusMessage({ type: 'error', text: err.message });
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <div className="dashboard-header">
        <h1 className="dashboard-title">Dispense & Bill</h1>
        <p className="dashboard-subtitle">Fulfill prescriptions with active Clinical Decision Support checking.</p>
      </div>

      <div className="profile-card" style={{ display: 'block' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)' }}>
          <ShoppingCart size={24} color="var(--text-primary)" />
          <h2 style={{ fontSize: '1.25rem', fontWeight: '600' }}>New Checkout</h2>
        </div>

        {statusMessage.text && (
          <div style={{ 
            padding: '16px', borderRadius: '8px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px',
            backgroundColor: statusMessage.type === 'success' ? '#ecfdf5' : '#fef2f2',
            color: statusMessage.type === 'success' ? '#065f46' : '#991b1b',
            border: `1px solid ${statusMessage.type === 'success' ? '#a7f3d0' : '#fecaca'}`
          }}>
            {statusMessage.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
            <span style={{ fontWeight: '500' }}>{statusMessage.text}</span>
          </div>
        )}

        <form onSubmit={handleCheckout}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Select Patient</label>
              <select 
                className="form-control" 
                value={selectedPatientId} 
                onChange={(e) => setSelectedPatientId(e.target.value)}
                disabled={loading}
                required
              >
                <option value="">-- Choose Patient --</option>
                {patients.map(p => (
                  <option key={p.id} value={p.id}>{p.name} (ID: #{p.id})</option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Select Medication</label>
              <select 
                className="form-control" 
                value={selectedMedicationId} 
                onChange={(e) => setSelectedMedicationId(e.target.value)}
                disabled={loading}
                required
              >
                <option value="">-- Choose Medication --</option>
                {stock.map(m => (
                  <option key={m.medication_id} value={m.medication_id}>
                    {m.medication_name} | Total Stock: {m.quantity_available} units
                  </option>
                ))}
              </select>
            </div>

            {/* DYNAMIC SAFETY ALERTS UI */}
            {checkingSafety && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                <Loader2 size={16} className="spinner" /> Running clinical safety checks...
              </div>
            )}
            
            {!checkingSafety && safetyChecked && safetyAlerts.length === 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#059669', fontSize: '0.875rem', fontWeight: '500', backgroundColor: '#ecfdf5', padding: '12px', borderRadius: '6px', border: '1px solid #a7f3d0' }}>
                <ShieldCheck size={18} /> Clinically Safe to Dispense
              </div>
            )}

            {!checkingSafety && safetyAlerts.length > 0 && (
              <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#b91c1c', marginBottom: '12px' }}>
                  <ShieldAlert size={20} />
                  <h3 style={{ fontWeight: '700', fontSize: '1rem', margin: 0 }}>Clinical Warning Detected</h3>
                </div>
                <ul style={{ color: '#991b1b', fontSize: '0.875rem', paddingLeft: '24px', margin: '0 0 16px 0', lineHeight: '1.6' }}>
                  {safetyAlerts.map((alert, idx) => <li key={idx}><strong>{alert}</strong></li>)}
                </ul>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.875rem', color: '#7f1d1d', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={overrideSafety} 
                    onChange={(e) => setOverrideSafety(e.target.checked)} 
                    style={{ cursor: 'pointer' }}
                  />
                  I acknowledge these risks and authorize override for dispensing.
                </label>
              </div>
            )}

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Quantity to Dispense</label>
              <input 
                type="number" 
                className="form-control" 
                min="1"
                placeholder="e.g., 30"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                disabled={loading || !selectedMedicationId}
                required
              />
            </div>

            <div style={{ marginTop: '16px', paddingTop: '20px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end' }}>
              <button 
                type="submit" 
                className="btn-primary" 
                style={{ 
                  padding: '12px 24px', 
                  fontSize: '1rem',
                  opacity: safetyAlerts.length > 0 && !overrideSafety ? 0.5 : 1,
                  cursor: safetyAlerts.length > 0 && !overrideSafety ? 'not-allowed' : 'pointer'
                }}
                disabled={loading || (safetyAlerts.length > 0 && !overrideSafety)}
              >
                Complete Checkout
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}