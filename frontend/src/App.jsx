import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { LayoutGrid, ShoppingCart, ShieldAlert, PackageSearch, Users, Settings } from 'lucide-react';

import Dashboard from './Dashboard';
import Inventory from './Inventory';
import Patients from './Patients';
import Dispense from './Dispense'; // <-- Import the new component
import './index.css';

const NavLink = ({ to, icon: Icon, label }) => {
  const location = useLocation();
  const isActive = location.pathname === to;
  
  return (
    <Link to={to} className={`nav-link ${isActive ? 'active' : ''}`}>
      <Icon size={20} />
      <span>{label}</span>
    </Link>
  );
};

export default function App() {
  return (
    <Router>
      <div className="app-container">
        
        <aside className="sidebar">
          <div className="sidebar-header">
            <h1 className="sidebar-title">
              SafePharma<span>.</span>
            </h1>
          </div>
          
          <nav className="sidebar-nav">
            <NavLink to="/" icon={LayoutGrid} label="Dashboard" />
            {/* NEW: Dispense & Bill Link */}
            <NavLink to="/dispense" icon={ShoppingCart} label="Dispense & Bill" />
            <NavLink to="/inventory" icon={PackageSearch} label="Inventory Engine" />
            <NavLink to="/safety" icon={ShieldAlert} label="Safety Checks" />
            <NavLink to="/patients" icon={Users} label="Patients" />
          </nav>

          <div className="sidebar-footer">
            <NavLink to="/settings" icon={Settings} label="Settings" />
          </div>
        </aside>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            {/* NEW: Dispense & Bill Route */}
            <Route path="/dispense" element={<Dispense />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/safety" element={<div className="placeholder-text">Safety Checks coming soon...</div>} />
            <Route path="/patients" element={<Patients />} />
            <Route path="/settings" element={<div className="placeholder-text">Settings coming soon...</div>} />
          </Routes>
        </main>

      </div>
    </Router>
  );
}