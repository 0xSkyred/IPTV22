import React from 'react';

const StatCard = ({ title, icon: Icon, children, variant }) => {
  const isAlert = variant === 'alert';
  const borderClass = isAlert ? 'border-orange-500/20 bg-orange-500/5' : 'border-slate-800';
  const headerColor = isAlert ? 'text-orange-500' : 'text-slate-500';

  return (
    <div className={`bg-slate-900 p-6 rounded-2xl border ${borderClass}`}>
      <div className={`flex justify-between ${headerColor} mb-4`}>
        <span className="text-sm font-bold uppercase tracking-wider">{title}</span>
        <Icon size={18} />
      </div>
      {children}
    </div>
  );
};

export default StatCard;
