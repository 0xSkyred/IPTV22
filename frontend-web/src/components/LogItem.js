import React from 'react';

const STATUS_STYLES = {
  processing: 'bg-blue-500/10 text-blue-400',
  completed: 'bg-green-500/10 text-green-400',
  failed: 'bg-red-500/10 text-red-400',
};

const LogItem = ({ title, jobId, status, statusLabel }) => (
  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex justify-between items-center">
    <div>
      <div className="text-slate-100 font-bold">{title}</div>
      <div className="text-slate-500 text-xs mt-1">UUID: {jobId}</div>
    </div>
    <span className={`px-2 py-1 rounded text-xs ${STATUS_STYLES[status] || ''}`}>
      {statusLabel}
    </span>
  </div>
);

export default LogItem;
