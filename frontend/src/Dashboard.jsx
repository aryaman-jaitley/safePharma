import React, { useState, useEffect } from 'react';
import { Layers, Info, ChevronLeft, ChevronRight, ShoppingBag, ReceiptText } from 'lucide-react';

export default function Dashboard() {
  const [stockOverview, setStockOverview] = useState([]);
  
  // NEW STATES: For Orders and Bills
  const [recentOrders, setRecentOrders] = useState([]);
  const [recentBills, setRecentBills] = useState([]);
  
  // NEW STATES: Pagination tracking
  const [orderPage, setOrderPage] = useState(0);
  const [billPage, setBillPage] = useState(0);
  
  const [loading, setLoading] = useState(true);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    // Fetch dashboard endpoints simultaneously
    Promise.all([
      fetch('http://127.0.0.1:8000/api/engine/stock-overview').then(res => res.json()),
      fetch('http://127.0.0.1:8000/api/dashboard/recent-restocks').then(res => res.json()),
      fetch('http://127.0.0.1:8000/api/dashboard/recent-billing').then(res => res.json())
    ])
    .then(([stockData, ordersData, billsData]) => {
      setStockOverview(stockData);
      setRecentOrders(ordersData);
      setRecentBills(billsData);
      setLoading(false);
    })
    .catch(err => console.error("Failed to fetch engine data", err));
  }, []);

  // Pagination Logic Helper Functions
  const displayedOrders = recentOrders.slice(orderPage * ITEMS_PER_PAGE, (orderPage + 1) * ITEMS_PER_PAGE);
  const displayedBills = recentBills.slice(billPage * ITEMS_PER_PAGE, (billPage + 1) * ITEMS_PER_PAGE);

  return (
    <div>
      <div className="dashboard-header">
        <h1 className="dashboard-title">System Overview</h1>
        <p className="dashboard-subtitle">Real-time pharmacy analytics and AI alerts.</p>
      </div>

      {/* -------------------------------------
          EXISTING: Stock & Auto-Restock
      ------------------------------------- */}
      <div style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '24px', marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <Layers size={20} color="var(--text-primary)" />
          <h2 style={{ fontSize: '1.125rem', fontWeight: '600' }}>Stock & Restock Projections</h2>
        </div>
        
        {loading ? (
          <div className="placeholder-text">Calculating supply chain metrics...</div>
        ) : (
          <div className="table-container" style={{ margin: 0, overflow: 'visible' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Medication</th>
                  <th>Current Stock</th>
                  <th>Estimated Depletion Date</th>
                  <th>Suggested Restock Amount</th>
                </tr>
              </thead>
              <tbody>
                {stockOverview.map((item) => (
                  <tr key={item.medication_id}>
                    <td style={{ fontWeight: '500' }}>{item.medication_name}</td>
                    <td>
                      <div className="tooltip-container">
                        {item.total_stock} units
                        <Info size={14} color="var(--text-secondary)" style={{ marginLeft: '4px', verticalAlign: 'middle' }} />
                        <div className="tooltip-content">
                          <div style={{ fontWeight: '600', marginBottom: '12px', color: '#9ca3af' }}>Last 5 Restocks</div>
                          {item.history.length === 0 ? (
                            <div>No restock history available.</div>
                          ) : (
                            item.history.map((hist, index) => (
                              <div key={index} className="history-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                                <span>Batch #{hist.batch_number}</span>
                                <span>+{hist.quantity} units</span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </td>
                    <td>{new Date(item.estimated_depletion_date).toLocaleDateString()}</td>
                    <td>
                      {item.suggested_restock_amount > 0 ? (
                        <span style={{ color: '#047857', fontWeight: '600' }}>Order {item.suggested_restock_amount} units</span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)' }}>Stock Sufficient</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* -------------------------------------
          NEW: Recent Orders (Restocks)
      ------------------------------------- */}
      <div style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '24px', marginBottom: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShoppingBag size={20} color="var(--text-primary)" />
            <h2 style={{ fontSize: '1.125rem', fontWeight: '600' }}>Recent Inventory Orders</h2>
          </div>
          
          {/* Pagination Controls */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button 
              className="btn-secondary" 
              style={{ padding: '6px' }}
              disabled={orderPage === 0} 
              onClick={() => setOrderPage(orderPage - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button 
              className="btn-secondary" 
              style={{ padding: '6px' }}
              disabled={(orderPage + 1) * ITEMS_PER_PAGE >= recentOrders.length} 
              onClick={() => setOrderPage(orderPage + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="placeholder-text">Loading recent orders...</div>
        ) : displayedOrders.length === 0 ? (
          <div className="placeholder-text" style={{ padding: '24px', textAlign: 'center' }}>No recent orders found.</div>
        ) : (
          <div className="table-container" style={{ margin: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Medication Name</th>
                  <th>Batch Number</th>
                  <th>Quantity Added</th>
                  <th>Set Expiry Date</th>
                </tr>
              </thead>
              <tbody>
                {displayedOrders.map((order) => (
                  <tr key={order.id}>
                    <td style={{ color: 'var(--text-secondary)' }}>ORD-{order.id}</td>
                    <td style={{ fontWeight: '500' }}>{order.medication}</td>
                    <td><span className="badge">{order.batch_number}</span></td>
                    <td style={{ color: '#047857', fontWeight: '500' }}>+{order.quantity_added} units</td>
                    <td>{new Date(order.expiry_date).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* -------------------------------------
          NEW: Recent Billing Details
      ------------------------------------- */}
      <div style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '24px', marginBottom: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ReceiptText size={20} color="var(--text-primary)" />
            <h2 style={{ fontSize: '1.125rem', fontWeight: '600' }}>Recent Dispense & Billing Activity</h2>
          </div>
          
          {/* Pagination Controls */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button 
              className="btn-secondary" 
              style={{ padding: '6px' }}
              disabled={billPage === 0} 
              onClick={() => setBillPage(billPage - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button 
              className="btn-secondary" 
              style={{ padding: '6px' }}
              disabled={(billPage + 1) * ITEMS_PER_PAGE >= recentBills.length} 
              onClick={() => setBillPage(billPage + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="placeholder-text">Loading billing history...</div>
        ) : displayedBills.length === 0 ? (
          <div className="placeholder-text" style={{ padding: '24px', textAlign: 'center' }}>No recent bills found.</div>
        ) : (
          <div className="table-container" style={{ margin: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Transaction Date</th>
                  <th>Transaction ID</th>
                  <th>Patient Name</th>
                  <th>Medication Dispensed</th>
                  <th>Quantity Billed</th>
                </tr>
              </thead>
              <tbody>
                {displayedBills.map((bill) => (
                  <tr key={bill.transaction_id}>
                    <td>{new Date(bill.date).toLocaleDateString()}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>TXN-{bill.transaction_id}</td>
                    <td style={{ fontWeight: '500' }}>{bill.patient_name}</td>
                    <td>{bill.medication}</td>
                    <td style={{ color: '#b91c1c', fontWeight: '500' }}>-{bill.quantity} units</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}