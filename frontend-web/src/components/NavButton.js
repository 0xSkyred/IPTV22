import React from 'react';

const NavButton = ({ label, icon: Icon, isActive, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${
      isActive
        ? 'bg-orange-600 text-white shadow-lg shadow-orange-900/20'
        : 'text-slate-400 hover:bg-slate-800'
    }`}
  >
    <Icon size={20} /> {label}
  </button>
);

export default NavButton;
