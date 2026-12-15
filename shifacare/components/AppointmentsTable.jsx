'use client';
import { StatusPill } from './ui';

export default function AppointmentsTable({ rows, onCancel, showPatient = true }) {
  if (!rows.length) {
    return <div className="rounded-xl border border-dashed border-pine-200 bg-white p-8 text-center text-stone-500">No appointments match these filters.</div>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-pine-200 bg-white">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-pine-50 text-stone-600">
          <tr>
            <th className="px-4 py-2.5 font-medium">#</th>
            {showPatient && <th className="px-4 py-2.5 font-medium">Patient</th>}
            <th className="px-4 py-2.5 font-medium">Doctor</th>
            <th className="px-4 py-2.5 font-medium">Date</th>
            <th className="px-4 py-2.5 font-medium">Time</th>
            <th className="px-4 py-2.5 font-medium">For</th>
            <th className="px-4 py-2.5 font-medium">Status</th>
            {onCancel && <th className="px-4 py-2.5" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-pine-100">
          {rows.map((a) => (
            <tr key={a.id} className={a.status === 'CANCELLED' ? 'text-stone-400' : ''}>
              <td className="px-4 py-2.5 tabular-nums">{a.id}</td>
              {showPatient && <td className="px-4 py-2.5 font-medium">{a.patientName}</td>}
              <td className="px-4 py-2.5">{a.doctorName}<div className="text-xs text-stone-400">{a.specialty}</div></td>
              <td className="px-4 py-2.5">{a.dateLabel}</td>
              <td className="px-4 py-2.5 tabular-nums">{a.time}</td>
              <td className="px-4 py-2.5">{a.forWhom || '—'}</td>
              <td className="px-4 py-2.5"><StatusPill status={a.status} /></td>
              {onCancel && (
                <td className="px-4 py-2.5 text-right">
                  {a.status === 'BOOKED' && (
                    <button onClick={() => onCancel(a)} className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50">Cancel</button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
