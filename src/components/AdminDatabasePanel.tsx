import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  Download,
  History,
  Receipt,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatDateShort, formatNaira, isValidImageUrl } from '../utils/format';

type SubTab = 'users' | 'activity' | 'receipts';
type ActivityFilter = 'all' | 'auth' | 'user' | 'appointment' | 'payment' | 'refund' | 'admin';

export function AdminDatabasePanel() {
  const {
    userDirectory,
    activityLogs,
    receipts,
    refreshDatabaseAudit,
    exportDatabaseBackup,
  } = useApp();

  const [subTab, setSubTab] = useState<SubTab>('users');
  const [query, setQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void refreshDatabaseAudit();
  }, [refreshDatabaseAudit]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshDatabaseAudit();
    } finally {
      setRefreshing(false);
    }
  };

  const normalizedQuery = query.trim().toLowerCase();

  const filteredUsers = useMemo(() => {
    return userDirectory.filter((u) => {
      if (!normalizedQuery) return true;
      return (
        u.name.toLowerCase().includes(normalizedQuery) ||
        u.username.toLowerCase().includes(normalizedQuery) ||
        u.phone.toLowerCase().includes(normalizedQuery) ||
        u.email.toLowerCase().includes(normalizedQuery) ||
        u.referralCode.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [userDirectory, normalizedQuery]);

  const filteredActivity = useMemo(() => {
    return activityLogs.filter((log) => {
      if (selectedUserId && log.userId !== selectedUserId) return false;
      if (activityFilter !== 'all') {
        if (activityFilter === 'auth' && !log.action.startsWith('auth.')) return false;
        if (activityFilter === 'user' && log.entityType !== 'user' && log.entityType !== 'page') {
          return false;
        }
        if (activityFilter === 'appointment' && log.entityType !== 'appointment') return false;
        if (activityFilter === 'payment' && log.entityType !== 'payment' && log.entityType !== 'receipt') {
          return false;
        }
        if (activityFilter === 'refund' && log.entityType !== 'refund') return false;
        if (
          activityFilter === 'admin' &&
          !['service', 'catalog', 'stylist', 'inquiry', 'review', 'system'].includes(log.entityType)
        ) {
          return false;
        }
      }
      if (!normalizedQuery) return true;
      return (
        log.userName.toLowerCase().includes(normalizedQuery) ||
        (log.username || '').toLowerCase().includes(normalizedQuery) ||
        log.action.toLowerCase().includes(normalizedQuery) ||
        log.description.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [activityLogs, selectedUserId, activityFilter, normalizedQuery]);

  const filteredReceipts = useMemo(() => {
    return receipts.filter((r) => {
      if (selectedUserId && r.userId !== selectedUserId) return false;
      if (!normalizedQuery) return true;
      return (
        r.receiptNumber.toLowerCase().includes(normalizedQuery) ||
        r.userName.toLowerCase().includes(normalizedQuery) ||
        (r.username || '').toLowerCase().includes(normalizedQuery) ||
        (r.userPhone || '').toLowerCase().includes(normalizedQuery) ||
        r.reference.toLowerCase().includes(normalizedQuery) ||
        r.serviceName.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [receipts, selectedUserId, normalizedQuery]);

  const selectedUser = selectedUserId
    ? userDirectory.find((u) => u.id === selectedUserId)
    : undefined;

  return (
    <section className="space-y-6">
      {/* Header & Backup Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#231714] inline-flex items-center gap-2">
            <Database className="w-6 h-6 text-[#0F766E]" aria-hidden="true" />
            Users, Activity &amp; Receipts Database
          </h2>
          <p className="text-xs text-[#665550] mt-1">
            Tracks every user profile, phone number, username, website activity, field change, and
            stored transaction receipt.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E8E0DC] bg-white hover:border-[#231714] text-xs font-semibold text-[#231714] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void exportDatabaseBackup()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#231714] hover:bg-[#E04843] text-white text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Backup (JSON)
          </button>
        </div>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-[#E8E0DC] p-4">
          <p className="text-xs text-[#665550]">Stored Users</p>
          <p className="font-display text-2xl font-bold text-[#231714] tabular-nums mt-0.5">
            {userDirectory.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#E8E0DC] p-4">
          <p className="text-xs text-[#665550]">Tracked Events &amp; Changes</p>
          <p className="font-display text-2xl font-bold text-[#0F766E] tabular-nums mt-0.5">
            {activityLogs.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#E8E0DC] p-4">
          <p className="text-xs text-[#665550]">Stored Receipts</p>
          <p className="font-display text-2xl font-bold text-[#C53631] tabular-nums mt-0.5">
            {receipts.length}
          </p>
        </div>
      </div>

      {/* Sub-tabs + Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#F3ECE6] gap-1 w-fit">
          {[
            { id: 'users' as SubTab, label: 'Users Directory', icon: Users },
            { id: 'activity' as SubTab, label: 'Activity & Changes', icon: History },
            { id: 'receipts' as SubTab, label: 'Transaction Receipts', icon: Receipt },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === id ? 'bg-white text-[#231714] shadow-sm' : 'text-[#665550] hover:text-[#231714]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#806F69] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, @username, phone, receipt..."
            className="w-full h-10 pl-9 pr-3.5 rounded-xl border border-[#E8E0DC] bg-white text-xs text-[#231714]"
          />
        </div>
      </div>

      {selectedUser && (
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#F0FAF9] border border-[#0F766E]/25 text-xs text-[#115E59]">
          <span>
            Filtering activity &amp; receipts for <strong>{selectedUser.name}</strong> (@
            {selectedUser.username}) · {selectedUser.phone || selectedUser.email}
          </span>
          <button
            type="button"
            onClick={() => setSelectedUserId(null)}
            className="font-semibold underline shrink-0"
          >
            Clear filter
          </button>
        </div>
      )}

      {/* Users Directory Table */}
      {subTab === 'users' && (
        <div className="overflow-x-auto border border-[#E8E0DC] rounded-2xl bg-white">
          {filteredUsers.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#665550]">
              No matching users recorded yet.
            </p>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF7F5] font-semibold text-[#665550] border-b border-[#E8E0DC]">
                <tr>
                  <th className="py-3 px-4">User / Username</th>
                  <th className="py-3 px-4">Phone &amp; Email</th>
                  <th className="py-3 px-4">Method / Role</th>
                  <th className="py-3 px-4 text-right">Bookings / Spend</th>
                  <th className="py-3 px-4 text-right">Activity</th>
                  <th className="py-3 px-4">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE7]">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-[#FAF7F5]/60">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#231714]">{u.name}</p>
                      <p className="text-[#806F69]">@{u.username}</p>
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <p className="text-[#231714] font-medium">{u.phone || '—'}</p>
                      <p className="text-[#665550]">
                        {u.email || '—'}{' '}
                        {u.email && u.emailVerified && (
                          <span className="text-[#0F766E] font-semibold">· Verified</span>
                        )}
                      </p>
                    </td>
                    <td className="py-3 px-4 capitalize text-[#665550]">
                      <p className="font-medium text-[#231714]">{u.role}</p>
                      <p>
                        {u.authMethod} · {u.loginCount} sign-ins
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      <p className="font-semibold text-[#231714]">{formatNaira(u.confirmedSpent)}</p>
                      <p className="text-[#665550]">
                        {u.appointmentCount} bookings · {u.receiptCount} receipts
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#665550]">
                      <p className="font-semibold text-[#0F766E]">{u.activityCount} events</p>
                      <p>{u.lastActiveAt ? formatDateShort(u.lastActiveAt) : formatDateShort(u.joinedAt)}</p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUserId(u.id);
                            setSubTab('activity');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E8E0DC] hover:border-[#231714] font-semibold text-[#231714]"
                        >
                          Activity
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUserId(u.id);
                            setSubTab('receipts');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E8E0DC] hover:border-[#231714] font-semibold text-[#231714]"
                        >
                          Receipts
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Activity & Field Change Audit Log */}
      {subTab === 'activity' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All Events'],
                ['auth', 'Sign-ins & Auth'],
                ['user', 'Profile & Pages'],
                ['appointment', 'Bookings'],
                ['payment', 'Payments & Receipts'],
                ['refund', 'Refunds'],
                ['admin', 'Admin Updates'],
              ] as [ActivityFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActivityFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  activityFilter === key
                    ? 'bg-[#231714] border-[#231714] text-white'
                    : 'bg-white border-[#E8E0DC] text-[#665550] hover:border-[#231714]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="border border-[#E8E0DC] rounded-2xl bg-white divide-y divide-[#F0EAE7]">
            {filteredActivity.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#665550]">
                No matching activity records found.
              </p>
            ) : (
              filteredActivity.slice(0, 150).map((log) => (
                <div key={log.id} className="p-4 space-y-1.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#231714]">
                        {log.userName}
                        {log.username ? ` (@${log.username})` : ''}
                      </span>
                      <span className="text-[#806F69] capitalize">· {log.userRole}</span>
                      <span className="px-2 py-0.5 rounded bg-[#F3ECE6] text-[#231714] font-semibold text-[11px]">
                        {log.action}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#806F69] tabular-nums">
                      {new Date(log.createdAt).toLocaleString()}
                      {log.ipHash ? ` · IP#${log.ipHash}` : ''}
                    </span>
                  </div>
                  <p className="text-xs text-[#4A3B36]">{log.description}</p>
                  {log.changes && log.changes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {log.changes.map((ch, idx) => (
                        <span
                          key={`${log.id}-${ch.field}-${idx}`}
                          className="text-[11px] px-2 py-0.5 rounded bg-[#FAF7F5] border border-[#E8E0DC] text-[#231714]"
                        >
                          <strong>{ch.field}:</strong> {String(ch.before ?? '—')} →{' '}
                          <span className="text-[#0F766E] font-medium">
                            {String(ch.after ?? '—')}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Transaction Receipts Archive */}
      {subTab === 'receipts' && (
        <div className="space-y-4">
          {filteredReceipts.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#665550] border border-[#E8E0DC] rounded-2xl bg-white">
              No transaction receipts recorded yet. Receipts are saved automatically whenever a
              user submits a payment.
            </div>
          ) : (
            filteredReceipts.map((rcp) => (
              <div
                key={rcp.id}
                className="border border-[#E8E0DC] rounded-2xl bg-white p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="font-display text-base font-bold text-[#231714] tabular-nums">
                      {rcp.receiptNumber}
                    </p>
                    <p className="text-xs text-[#231714] font-medium">
                      {rcp.userName}
                      {rcp.username ? ` (@${rcp.username})` : ''} · {rcp.userPhone || rcp.userEmail || '—'}
                    </p>
                    <p className="text-xs text-[#665550]">
                      {rcp.serviceName}
                      {rcp.stylistName ? ` with ${rcp.stylistName}` : ''} ·{' '}
                      {rcp.appointmentDate ? `${formatDateShort(rcp.appointmentDate)} ${rcp.appointmentTime || ''}` : ''}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="font-display text-lg font-bold text-[#231714] tabular-nums">
                      {formatNaira(rcp.amount)}
                    </p>
                    <p
                      className={`text-xs font-semibold capitalize ${
                        rcp.status === 'confirmed'
                          ? 'text-[#0F766E]'
                          : rcp.status === 'rejected'
                            ? 'text-[#C53631]'
                            : 'text-[#B45309]'
                      }`}
                    >
                      {rcp.status.replace('_', ' ')}
                    </p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-2 text-[11px] bg-[#FAF7F5] border border-[#E8E0DC] rounded-xl p-3 tabular-nums text-[#4A3B36]">
                  <div>
                    <span className="text-[#806F69]">Ref:</span> <strong>{rcp.reference}</strong>
                  </div>
                  <div>
                    <span className="text-[#806F69]">Method:</span>{' '}
                    {rcp.method === 'bank_transfer'
                      ? `Bank Transfer (${rcp.transferSenderName || 'Sender'})`
                      : `${rcp.cardBrand || 'Card'} •••• ${rcp.cardLast4 || '0000'}`}
                  </div>
                  <div>
                    <span className="text-[#806F69]">Balance Left:</span>{' '}
                    <strong>{formatNaira(rcp.remainingBalance ?? 0)}</strong>
                  </div>
                </div>

                {rcp.receiptImage && isValidImageUrl(rcp.receiptImage) && (
                  <img
                    src={rcp.receiptImage}
                    alt={`Receipt ${rcp.receiptNumber}`}
                    className="max-h-48 rounded-xl border border-[#E8E0DC] object-contain"
                  />
                )}

                <p className="text-[11px] text-[#806F69] tabular-nums">
                  Issued {new Date(rcp.issuedAt).toLocaleString()}
                  {rcp.confirmedAt
                    ? ` · Verified ${new Date(rcp.confirmedAt).toLocaleString()} by ${rcp.confirmedByName || 'Admin'}`
                    : ''}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
