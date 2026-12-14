import { useEffect, useMemo, useState } from 'react';
import { Save, Shield, UserCheck, Users, Warehouse, X } from 'lucide-react';
import api, { getApiError } from '../api';
import { KpiStatCard, PageHeader, StatusBadge } from '../components/ui';
import './Team.css';

const roleOptions = [
  { value: 'company_admin', label: 'Company Admin' },
  { value: 'warehouse_manager', label: 'Warehouse Manager' },
  { value: 'warehouse_staff', label: 'Warehouse Staff' },
  { value: 'auditor', label: 'Auditor (read only)' },
];

const emptyEmployeeForm = {
  email: '',
  role: 'warehouse_staff',
  assignedWarehouseIds: [],
  reason: '',
};

export default function Team({ companyId, permissionCatalog = [], onUpgrade }) {
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState({});
  const [reason, setReason] = useState('');
  const [employeeForm, setEmployeeForm] = useState(emptyEmployeeForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addingEmployee, setAddingEmployee] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [limitDetails, setLimitDetails] = useState(null);

  const selected = members.find((member) => member.user?.id === selectedId) || null;
  const permissions = useMemo(() => [...new Set(permissionCatalog)].sort(), [permissionCatalog]);
  const canManageUsers = permissionCatalog.includes('users.manage');

  const loadMembers = async () => {
    if (!companyId) return;
    setLoading(true);
    setError('');
    try {
      const [membersResponse, warehousesResponse, invitationsResponse] = await Promise.all([
        api.get(`/companies/${companyId}/members`),
        api.get('/warehouses'),
        api.get(`/companies/${companyId}/invitations`),
      ]);
      const rows = membersResponse.data.data || [];
      setMembers(rows);
      setWarehouses(warehousesResponse.data.data || []);
      setInvitations(invitationsResponse.data.data || []);
      setSelectedId((current) =>
        rows.some((member) => member.user?.id === current) ? current : ''
      );
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
    const pending = sessionStorage.getItem('wf.pendingInvite');
    if (pending) {
      try { setEmployeeForm(JSON.parse(pending)); setNotice('Your invitation details were restored. Upgrade completed; retry the invitation when ready.'); }
      catch { sessionStorage.removeItem('wf.pendingInvite'); }
    }
  }, [companyId]);

  useEffect(() => {
    if (!selected) {
      setDraft({});
      return;
    }
    setDraft(
      Object.fromEntries(
        (selected.permissionOverrides || []).map((row) => [row.permission, row.effect])
      )
    );
    setReason('');
  }, [selectedId, members]);

  const saveOverrides = async (event) => {
    event.preventDefault();
    if (!selected || !reason.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    const permissionOverrides = Object.entries(draft)
      .filter(([, effect]) => effect === 'allow' || effect === 'deny')
      .map(([permission, effect]) => ({ permission, effect }));
    try {
      const { data } = await api.patch(
        `/companies/${companyId}/members/${selected.user.id}/permissions`,
        {
          expectedRevision: selected.revision,
          reason: reason.trim(),
          permissionOverrides,
        }
      );
      setMembers((current) =>
        current.map((member) => (member.user?.id === selected.user.id ? data.data : member))
      );
      setNotice('Permission overrides saved and audited.');
      setReason('');
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const addEmployee = async (event) => {
    event.preventDefault();
    if (!companyId || addingEmployee) return;
    const email = employeeForm.email.trim().toLowerCase();
    const warehouseScoped = employeeForm.role !== 'company_admin';
    if (warehouseScoped && employeeForm.assignedWarehouseIds.length === 0) {
      setError('Choose at least one warehouse for this role.');
      return;
    }
    if (!employeeForm.reason.trim()) {
      setError('Enter a reason for adding this employee.');
      return;
    }

    setAddingEmployee(true);
    setError('');
    setNotice('');
    try {
      await api.post(`/companies/${companyId}/invitations`, {
        email,
        role: employeeForm.role,
        assignedWarehouseIds: employeeForm.assignedWarehouseIds,
        reason: employeeForm.reason.trim(),
      });
      setEmployeeForm(emptyEmployeeForm);
      sessionStorage.removeItem('wf.pendingInvite');
      setLimitDetails(null);
      setNotice('If the address can receive WareFlow invitations, a one-time link will arrive shortly.');
      await loadMembers();
    } catch (requestError) {
      const info = requestError.response?.data;
      if (info?.code === 'SUBSCRIPTION_LIMIT_REACHED' && info.details) {
        sessionStorage.setItem('wf.pendingInvite', JSON.stringify({ ...employeeForm, email }));
        setLimitDetails(info.details);
      }
      setError(getApiError(requestError));
    } finally {
      setAddingEmployee(false);
    }
  };

  const revokeInvitation = async (invitation) => {
    try {
      await api.delete(`/companies/${companyId}/invitations/${invitation.id}`);
      setInvitations((current) => current.filter((row) => row.id !== invitation.id));
      setNotice('Invitation revoked.');
      setError('');
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  };

  const toggleWarehouse = (warehouseId) => {
    setEmployeeForm((current) => ({
      ...current,
      assignedWarehouseIds: current.assignedWarehouseIds.includes(warehouseId)
        ? current.assignedWarehouseIds.filter((id) => id !== warehouseId)
        : [...current.assignedWarehouseIds, warehouseId],
    }));
  };

  const activeMembers = members.filter((m) => m.status === 'active').length;
  const adminCount = members.filter((m) => m.role === 'company_admin').length;

  return (
    <section className="team-page">
      <PageHeader
        eyebrow="ACCESS CONTROL"
        title="Employees and Roles"
        subtitle="Manage active company memberships, warehouse assignments, and explicit permission overrides."
      />

      {error && (
        <div className="data-error" role="alert">
          {error}
          {limitDetails && <div className="team-upgrade-prompt"><p>Current plan: <strong>{limitDetails.plan}</strong> · {limitDetails.used} of {limitDetails.limit} {limitDetails.resource} used.{limitDetails.checkoutInProgress && ' A checkout is already in progress; you can resume it from the plans page.'}</p><button type="button" onClick={onUpgrade}>{limitDetails.checkoutInProgress ? 'Resume checkout' : 'Upgrade plan'}</button></div>}
        </div>
      )}
      {notice && (
        <div className="data-success" role="status">
          {notice}
        </div>
      )}

      <div className="management-stats">
        <KpiStatCard
          title="Company Members"
          value={members.length}
          subtitle={`${activeMembers} active memberships`}
          icon={Users}
          tone="blue"
          loading={loading}
        />
        <KpiStatCard
          title="Company Admins"
          value={adminCount}
          subtitle="Full tenant access"
          icon={Shield}
          tone="violet"
          loading={loading}
        />
        <KpiStatCard
          title="Assigned Warehouses"
          value={warehouses.length}
          subtitle="Available for staff scoping"
          icon={Warehouse}
          tone="emerald"
          loading={loading}
        />
      </div>

      {canManageUsers && (
        <div className="panel team-add-panel">
          <div className="team-add-heading">
            <div>
              <h3>
                <UserCheck size={18} /> Invite an employee
              </h3>
              <p>
                Send a one-use link that expires in 7 days. Membership access starts only after the
                person accepts the invitation.
              </p>
            </div>
          </div>
          <form className="team-add-form" onSubmit={addEmployee}>
            <label>
              Email address
              <input
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={employeeForm.email}
                onChange={(event) =>
                  setEmployeeForm((current) => ({ ...current, email: event.target.value }))
                }
                placeholder="employee@company.com"
              />
            </label>
            <label>
              Company role
              <select
                value={employeeForm.role}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    role: event.target.value,
                    assignedWarehouseIds:
                      event.target.value === 'company_admin' ? [] : current.assignedWarehouseIds,
                  }))
                }
              >
                {roleOptions.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </label>
            {employeeForm.role !== 'company_admin' && (
              <fieldset className="team-warehouse-choices">
                <legend>Assigned warehouses</legend>
                {warehouses.map((warehouse) => (
                  <label key={warehouse._id}>
                    <input
                      type="checkbox"
                      checked={employeeForm.assignedWarehouseIds.includes(String(warehouse._id))}
                      onChange={() => toggleWarehouse(String(warehouse._id))}
                    />
                    <span>
                      {warehouse.name} <small className="warehouse-id">({warehouse.code})</small>
                    </span>
                  </label>
                ))}
                {!warehouses.length && (
                  <p>Create an active warehouse before adding a warehouse-scoped employee.</p>
                )}
              </fieldset>
            )}
            <label className="team-add-reason">
              Reason for adding this employee
              <input
                required
                maxLength={500}
                value={employeeForm.reason}
                onChange={(event) =>
                  setEmployeeForm((current) => ({ ...current, reason: event.target.value }))
                }
                placeholder="For example: Assigned to receiving at Mumbai Warehouse"
              />
            </label>
            <button
              className="primary-btn"
              type="submit"
              disabled={
                addingEmployee ||
                loading ||
                (employeeForm.role !== 'company_admin' &&
                  (!warehouses.length || !employeeForm.assignedWarehouseIds.length))
              }
            >
              <Users size={16} /> {addingEmployee ? 'Sending…' : 'Send invitation'}
            </button>
          </form>
        </div>
      )}

      {canManageUsers && invitations.length > 0 && (
        <div className="panel team-panel">
          <div className="team-panel-head">
            <h3><UserCheck size={18} /> Pending invitations</h3>
            <p>{invitations.length} awaiting acceptance</p>
          </div>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>EMAIL</th><th>ROLE</th><th>EXPIRES</th><th>ACTION</th></tr></thead>
              <tbody>
                {invitations.map((invitation) => (
                  <tr key={invitation.id}>
                    <td>{invitation.email}</td>
                    <td><span className="wf-cat-pill">{invitation.role.replaceAll('_', ' ')}</span></td>
                    <td>{new Date(invitation.expiresAt).toLocaleString()}</td>
                    <td><button type="button" className="stock-action-btn" onClick={() => revokeInvitation(invitation)}><X size={14} /> Revoke</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {loading ? (
        <div className="panel">Loading company members…</div>
      ) : (
        <div className="panel team-panel">
          <div className="team-panel-head">
            <h3>
              <Users size={18} /> Company members
            </h3>
            <p>{members.length} member records</p>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>EMPLOYEE</th>
                  <th>ROLE</th>
                  <th>STATUS</th>
                  <th>WAREHOUSE ASSIGNMENTS</th>
                  <th>PERMISSIONS</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.user?.id || member.id}>
                    <td>
                      <strong>
                        {member.user?.name || member.user?.email || 'Unavailable account'}
                      </strong>
                      <small>{member.user?.email || member.user?.id}</small>
                    </td>
                    <td>
                      <span className="wf-cat-pill">{member.role.replaceAll('_', ' ')}</span>
                    </td>
                    <td>
                      <StatusBadge status={member.status} />
                    </td>
                    <td>
                      {member.assignedWarehouseIds?.length
                        ? `${member.assignedWarehouseIds.length} warehouse(s)`
                        : 'Company-wide'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="stock-action-btn"
                        disabled={!member.user?.id || member.status !== 'active'}
                        onClick={() => setSelectedId(member.user.id)}
                      >
                        Configure
                      </button>
                    </td>
                  </tr>
                ))}
                {!members.length && (
                  <tr>
                    <td colSpan="5" className="data-empty">
                      No company members found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selected && (
        <div className="panel team-permission-editor">
          <div className="team-editor-head">
            <div>
              <h3>Permission overrides: {selected.user?.name || selected.user?.email}</h3>
              <p>
                Role defaults apply unless a permission is explicitly allowed or denied. Deny
                overrides always take precedence.
              </p>
            </div>
          </div>
          <form onSubmit={saveOverrides}>
            <div className="team-permission-grid">
              {permissions.map((permission) => (
                <label key={permission}>
                  <span>{permission}</span>
                  <select
                    value={draft[permission] || ''}
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, [permission]: event.target.value }))
                    }
                  >
                    <option value="">Use role default</option>
                    <option value="allow">Allow</option>
                    <option value="deny">Deny</option>
                  </select>
                </label>
              ))}
            </div>
            <label className="team-reason">
              Reason for this change
              <input
                required
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Explain why this employee needs different access"
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="cancel-btn" onClick={() => setSelectedId('')}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={saving || !reason.trim()}>
                <Save size={16} />
                {saving ? 'Saving…' : 'Save permissions'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
