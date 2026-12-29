import React, { useEffect, useState } from 'react';
import directoryService from '../../../src/modules/10-communication/services/directoryService';
import './UserPicker.css';

const ROLE_METHODS = {
  doctor: 'searchDoctors',
  patient: 'searchPatients',
  pharmacy: 'searchPharmacies',
  lab: 'searchLabs',
};

const UserPicker = ({
  role = 'doctor',
  value = [],
  onChange,
  multiple = true,
  placeholder = 'Search by name or email...',
}) => {
  const [q, setQ] = useState('');
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    const fn =
      directoryService[ROLE_METHODS[role]] || directoryService.searchDoctors;
    const timer = setTimeout(async () => {
      try {
        const res = await fn(q);
        if (!cancel) setOptions(res?.data || []);
      } catch {
        if (!cancel) setOptions([]);
      } finally {
        if (!cancel) setLoading(false);
      }
    }, 250);
    return () => {
      cancel = true;
      clearTimeout(timer);
    };
  }, [q, role]);

  const isSelected = (id) => (multiple ? value.includes(id) : value === id);
  const toggle = (id) =>
    multiple
      ? onChange(isSelected(id) ? value.filter((x) => x !== id) : [...value, id])
      : onChange(id);

  return (
    <div className="user-picker">
      <input
        className="user-picker-input"
        placeholder={placeholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {loading && <div className="user-picker-hint">Searching...</div>}
      <div className="user-picker-list">
        {!loading && options.length === 0 && (
          <div className="user-picker-hint">No matches</div>
        )}
        {options.map((u) => (
          <div
            key={u._id}
            className={`user-picker-item ${isSelected(u._id) ? 'selected' : ''}`}
            onClick={() => toggle(u._id)}
          >
            <span className="user-picker-name">{u.fullName || u.email}</span>
            <span className="user-picker-meta">
              {u.role} · {u.email}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default UserPicker;