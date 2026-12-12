import { useCallback, useEffect, useState } from 'react';
import AlertBanner from '../components/common/AlertBanner.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';
import DataTable from '../components/common/DataTable.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { fetchUsers, updateUserRole } from '../services/userService.js';
import { USER_ROLES } from '../utils/constants.js';
import { extractApiErrorMessage, formatUtcDateTime } from '../utils/formatters.js';

export default function UsersPage() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [pendingRoleChange, setPendingRoleChange] = useState(null);
  const [updating, setUpdating] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchUsers();
      setUsers(list || []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load registered users.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleConfirmRoleChange = async () => {
    if (!pendingRoleChange) return;
    setUpdating(true);
    setError('');
    setSuccessMsg('');
    try {
      const updated = await updateUserRole(pendingRoleChange.user.id, pendingRoleChange.nextRole);
      setSuccessMsg(`Updated ${updated.name}'s role to ${updated.role}.`);
      setPendingRoleChange(null);
      await loadUsers();
    } catch (err) {
      setPendingRoleChange(null);
      setError(extractApiErrorMessage(err, 'Failed to update user role.'));
    } finally {
      setUpdating(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'User',
      render: (row) => (
        <div>
          <p className="font-medium text-white">
            {row.name}
            {row.id === currentUser?.id && (
              <span className="ml-2 text-[11px] text-sky-400">(You)</span>
            )}
          </p>
          <p className="text-xs text-slate-400">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            row.role === USER_ROLES.ADMIN
              ? 'border-violet-500/40 bg-violet-500/15 text-violet-300'
              : 'border-sky-500/40 bg-sky-500/15 text-sky-300'
          }`}
        >
          {row.role}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Created At',
      render: (row) => (
        <span className="text-xs text-slate-400">{formatUtcDateTime(row.createdAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Role Management',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (row) => {
        const isSelf = row.id === currentUser?.id;
        const nextRole =
          row.role === USER_ROLES.ADMIN ? USER_ROLES.ENGINEER : USER_ROLES.ADMIN;

        return (
          <button
            type="button"
            disabled={isSelf}
            onClick={() => setPendingRoleChange({ user: row, nextRole })}
            title={isSelf ? 'Users cannot modify their own role' : `Change role to ${nextRole}`}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isSelf ? 'Current Account' : `Switch to ${nextRole}`}
          </button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-white">User &amp; Role Administration</h2>
        <p className="text-xs text-slate-400">
          Manage ADMIN and ENGINEER access roles. Administrators cannot alter their own role.
        </p>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner variant="success" message={successMsg} onDismiss={() => setSuccessMsg('')} />

      <DataTable
        columns={columns}
        data={users}
        loading={loading}
        rowKey={(row) => row.id}
        emptyTitle="No registered users"
        emptyDescription="Registered team members will appear here."
      />

      <ConfirmDialog
        open={Boolean(pendingRoleChange)}
        variant="primary"
        loading={updating}
        title="Confirm Role Update"
        description={
          pendingRoleChange
            ? `Change ${pendingRoleChange.user.name} (${pendingRoleChange.user.email}) from ${pendingRoleChange.user.role} to ${pendingRoleChange.nextRole}?`
            : ''
        }
        confirmLabel="Update Role"
        onConfirm={handleConfirmRoleChange}
        onCancel={() => setPendingRoleChange(null)}
      />
    </div>
  );
}
