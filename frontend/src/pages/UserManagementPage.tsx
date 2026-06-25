import React, { useEffect, useState } from 'react';
import { Shield, Plus, Edit2, Trash2, Search, Loader2, X, AlertTriangle } from 'lucide-react';
import { apiService } from '../services/api';
import toast from 'react-hot-toast';

const UserManagementPage: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  
  // Form values
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'tutor' | 'student'>('tutor');
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await apiService.getUsers();
      setUsers(data.items || data);
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleOpenCreate = () => {
    setEditingUser(null);
    setName('');
    setEmail('');
    setPassword('');
    setRole('tutor');
    setShowFormModal(true);
  };

  const handleOpenEdit = (user: any) => {
    setEditingUser(user);
    setName(user.name || '');
    setEmail(user.email || '');
    setPassword(''); // Leave empty if unchanged
    setRole(user.role || 'tutor');
    setShowFormModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      toast.error('Name and Email are required');
      return;
    }
    if (!editingUser && !password) {
      toast.error('Password is required for new users');
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        name,
        email,
        role,
      };
      if (password) {
        payload.password = password;
      }

      if (editingUser) {
        await apiService.updateUser(editingUser.id, payload);
        toast.success('User updated successfully');
      } else {
        await apiService.createUser(payload);
        toast.success('User created successfully');
      }
      setShowFormModal(false);
      fetchUsers();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save user');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      return;
    }
    try {
      await apiService.deleteUser(id);
      toast.success('User deleted successfully');
      fetchUsers();
    } catch {
      toast.error('Failed to delete user');
    }
  };

  const filteredUsers = users.filter(u => 
    (u.name?.toLowerCase().includes(search.toLowerCase()) || '') ||
    (u.email?.toLowerCase().includes(search.toLowerCase()) || '') ||
    (u.role?.toLowerCase().includes(search.toLowerCase()) || '')
  );

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Title */}
      <div className="flex justify-between items-center border-b border-slate-200 pb-4.5">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">User Management</h2>
          <p className="text-xs text-slate-500 font-semibold mt-0.5">Manage administrative roles, counselors, tutors, and student portal credentials</p>
        </div>
        <button onClick={handleOpenCreate} className="btn-primary flex items-center gap-2 cursor-pointer">
          <Plus size={15} />
          <span>Add User</span>
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search users by name, email, or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
          />
        </div>
        <div className="text-xs font-semibold text-slate-500">
          Showing {filteredUsers.length} of {users.length} users
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton h-16 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-400">
          <Shield size={36} className="mx-auto mb-3 opacity-60 text-indigo-500" />
          <p className="text-sm font-bold text-slate-600">No users found</p>
          <p className="text-xs text-slate-400 mt-1">Try resetting search filters or add a new portal user.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800">{u.name || 'Portal User'}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">UID: {u.id}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-600 font-medium">
                      {u.email}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border ${
                        u.role === 'admin' ? 'text-indigo-700 bg-indigo-50 border-indigo-100' :
                        u.role === 'tutor' || u.role === 'advisor' ? 'text-emerald-700 bg-emerald-50 border-emerald-100' :
                        'text-amber-700 bg-amber-50 border-amber-100'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>Active</span>
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleOpenEdit(u)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-100 hover:bg-indigo-50 transition-colors cursor-pointer"
                          title="Edit User"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          onClick={() => handleDelete(u.id)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-red-600 hover:border-red-100 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Delete User"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full overflow-hidden animate-fade-in">
            <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                {editingUser ? 'Edit User Credentials' : 'Create Portal User'}
              </h3>
              <button onClick={() => setShowFormModal(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={16} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Sarah Jenkins"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. s.jenkins@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Password</label>
                  {editingUser && (
                    <span className="text-[9px] text-slate-400 font-semibold">(Leave blank to keep current)</span>
                  )}
                </div>
                <input
                  type="password"
                  required={!editingUser}
                  placeholder={editingUser ? "••••••••" : "Minimum 6 characters"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">System Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as any)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-semibold text-slate-700"
                >
                  <option value="admin">Administrator</option>
                  <option value="tutor">Academic Tutor/Advisor</option>
                  <option value="student">Student Portal Access</option>
                </select>
              </div>

              {role === 'student' && !editingUser && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex gap-2.5 items-start">
                  <AlertTriangle size={15} className="text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-[10px] font-semibold text-amber-800 leading-relaxed">
                    <strong>Note:</strong> Creating a student user allows them to log in. To display predictive metrics, their email prefix/username must match a student profile ID in the ingested OULAD dataset.
                  </p>
                </div>
              )}

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-100 mt-6">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="btn-ghost text-xs px-4"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary text-xs px-5"
                  disabled={submitting}
                >
                  {submitting ? (
                    <><Loader2 size={13} className="animate-spin" /> <span>Saving User...</span></>
                  ) : (
                    <span>Save User</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagementPage;
