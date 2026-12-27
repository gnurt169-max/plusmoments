'use client';

import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  KeyRound,
  Trash2,
  Edit2,
  CheckCircle2,
  XCircle,
  Clock,
  Mail,
  User,
  Lock,
  Loader2,
  ShieldAlert,
  Crown,
  Copy,
  Check,
  Aperture,
  X,
  History,
  Users,
} from 'lucide-react';
import {
  MODULE_PRESETS,
  MODULE_PRESET_MAP,
  generateUsernameFromFullName,
  sanitizePermissions,
  type ModulePermission,
} from '@/lib/rbac';
import { LoginAuditLogPanel } from '@/components/admin/LoginAuditLogPanel';
import { AdminCustomersPanel } from '@/components/admin/AdminCustomersPanel';

interface AdminUserItem {
  id: string;
  username: string;
  fullName: string;
  email: string | null;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'EDITOR' | 'USER';
  permissions: ModulePermission[];
  displayLabel: string | null;
  mustChangePassword?: boolean;
  hasBlankPassword?: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

interface HandoverCredentials {
  fullName: string;
  username: string;
  email?: string | null;
  password?: string;
  hasBlankPassword?: boolean;
  role: string;
  permissions: ModulePermission[];
  displayLabel?: string | null;
}

function buildHandoverText(cred: HandoverCredentials): string {
  const roleLabel =
    cred.role === 'ADMIN' || cred.role === 'SUPER_ADMIN'
      ? 'Toàn quyền Quản Trị Tổng (ADMIN)'
      : cred.displayLabel?.trim() ||
        (cred.permissions.length > 0
          ? cred.permissions.map((p) => MODULE_PRESET_MAP[p]?.label || p).join(', ')
          : 'Tổng Quan & Kho Media');

  const accountLine = cred.email
    ? `${cred.username} (hoặc ${cred.email})`
    : cred.username;

  if (cred.hasBlankPassword || cred.password === '') {
    return [
      'Thông tin đăng nhập hệ thống PlusMoments CMS:',
      '• Link đăng nhập: https://plusmoments.vn/admin/login',
      `• Tài khoản: ${accountLine}`,
      '• Mật khẩu: Để trống (Bấm Đăng nhập trực tiếp, sau đó hệ thống sẽ yêu cầu bạn tự tạo mật khẩu mới)',
      `• Phân hệ phụ trách: ${roleLabel}`,
    ].join('\n');
  }

  return [
    'Thông tin đăng nhập hệ thống PlusMoments CMS:',
    '• Link đăng nhập: https://plusmoments.vn/admin/login',
    `• Tài khoản: ${accountLine}`,
    `• Mật khẩu: ${cred.password || '(Dùng mật khẩu đã cấp hoặc liên hệ Admin đặt lại)'}`,
    `• Phân hệ phụ trách: ${roleLabel}`,
  ].join('\n');
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [currentUserRole, setCurrentUserRole] = useState<string>('ADMIN');
  const [currentUsername, setCurrentUsername] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'USERS' | 'CUSTOMERS' | 'AUDIT_LOGS'>('USERS');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Handover banner after creating user or resetting password
  const [recentHandover, setRecentHandover] = useState<HandoverCredentials | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);

  // Create form state
  const [formUsername, setFormUsername] = useState('');
  const [formFullName, setFormFullName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [isUsernameEdited, setIsUsernameEdited] = useState(false);
  const [isEmailEdited, setIsEmailEdited] = useState(false);
  const [formRole, setFormRole] = useState<'ADMIN' | 'EDITOR' | 'SUPER_ADMIN'>('EDITOR');
  const [formPermissions, setFormPermissions] = useState<ModulePermission[]>(['ALBUMS']);
  const [formDisplayLabel, setFormDisplayLabel] = useState('Phụ trách Bộ Sưu Tập Album');
  const [formMustChangePassword, setFormMustChangePassword] = useState(true);
  const [createSubmitting, setCreateSubmitting] = useState(false);

  const handleFullNameChange = (value: string) => {
    setFormFullName(value);
    const generated = generateUsernameFromFullName(value);
    if (!isUsernameEdited) {
      setFormUsername(generated);
    }
    if (!isEmailEdited) {
      setFormEmail(generated ? `${generated}@plusmoments.vn` : '');
    }
  };

  const handleUsernameChange = (value: string) => {
    setFormUsername(value);
    setIsUsernameEdited(value.trim().length > 0);
  };

  const handleEmailChange = (value: string) => {
    setFormEmail(value);
    setIsEmailEdited(value.trim().length > 0);
  };

  // Edit form state
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'ADMIN' | 'EDITOR' | 'USER' | 'SUPER_ADMIN'>('EDITOR');
  const [editPermissions, setEditPermissions] = useState<ModulePermission[]>([]);
  const [editDisplayLabel, setEditDisplayLabel] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Reset password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetForceChange, setResetForceChange] = useState(true);
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể tải danh sách tài khoản.');
      } else {
        setUsers(
          (data.users || []).map((u: any) => ({
            ...u,
            permissions: sanitizePermissions(u.permissions),
            displayLabel: u.displayLabel || null,
          }))
        );
        setCurrentUserRole(data.currentUserRole || 'ADMIN');
        setCurrentUsername(data.currentUsername || '');
      }
    } catch {
      setError('Lỗi kết nối khi tải danh sách.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const copyCredentials = async (cred: HandoverCredentials, key: string) => {
    const text = buildHandoverText(cred);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2400);
    } catch {
      alert('Không thể truy cập clipboard. Vui lòng copy thủ công.');
    }
  };

  const applyCreatePreset = (perm: ModulePermission) => {
    const preset = MODULE_PRESET_MAP[perm];
    setFormRole('EDITOR');
    setFormPermissions([perm]);
    setFormDisplayLabel(preset.defaultDisplayLabel);
  };

  const toggleCreatePermission = (perm: ModulePermission) => {
    setFormPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const applyEditPreset = (perm: ModulePermission) => {
    const preset = MODULE_PRESET_MAP[perm];
    setEditRole('EDITOR');
    setEditPermissions([perm]);
    setEditDisplayLabel(preset.defaultDisplayLabel);
  };

  const toggleEditPermission = (perm: ModulePermission) => {
    setEditPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createSubmitting) return;

    if (formRole === 'EDITOR' && formPermissions.length === 0) {
      alert('Vui lòng chọn ít nhất 1 phân hệ cho thành viên EDITOR.');
      return;
    }

    setCreateSubmitting(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: formUsername,
          fullName: formFullName,
          email: formEmail,
          password: formPassword,
          role: formRole,
          permissions: formRole === 'EDITOR' ? formPermissions : [],
          displayLabel: formDisplayLabel,
          mustChangePassword: formMustChangePassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Tạo tài khoản thất bại');
      } else {
        setRecentHandover({
          fullName: formFullName.trim(),
          username: formUsername.trim().toLowerCase(),
          email: formEmail.trim() || null,
          password: formPassword,
          hasBlankPassword: formPassword.length === 0,
          role: formRole,
          permissions: formRole === 'EDITOR' ? formPermissions : [],
          displayLabel: formDisplayLabel.trim() || null,
        });
        setIsCreateModalOpen(false);
        setFormUsername('');
        setFormFullName('');
        setFormEmail('');
        setFormPassword('');
        setIsUsernameEdited(false);
        setIsEmailEdited(false);
        setFormRole('EDITOR');
        setFormPermissions(['ALBUMS']);
        setFormDisplayLabel('Phụ trách Bộ Sưu Tập Album');
        setFormMustChangePassword(true);
        fetchUsers();
      }
    } catch {
      alert('Lỗi mạng khi tạo tài khoản');
    } finally {
      setCreateSubmitting(false);
    }
  };

  const openEditModal = (user: AdminUserItem) => {
    setSelectedUser(user);
    setEditFullName(user.fullName);
    setEditEmail(user.email || '');
    setEditRole(user.role);
    setEditPermissions(sanitizePermissions(user.permissions));
    setEditDisplayLabel(user.displayLabel || '');
    setIsEditModalOpen(true);
  };

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser || editSubmitting) return;

    const isScoped = editRole === 'EDITOR' || editRole === 'USER';
    if (isScoped && editPermissions.length === 0) {
      alert('Vui lòng chọn ít nhất 1 phân hệ cho thành viên.');
      return;
    }

    setEditSubmitting(true);
    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: editFullName,
          email: editEmail,
          role: editRole,
          permissions: isScoped ? editPermissions : [],
          displayLabel: editDisplayLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Cập nhật tài khoản thất bại');
      } else {
        setIsEditModalOpen(false);
        setSelectedUser(null);
        fetchUsers();
      }
    } catch {
      alert('Lỗi mạng khi cập nhật tài khoản');
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleToggleActive = async (user: AdminUserItem) => {
    if (user.username === 'trunglnm') {
      alert('Tài khoản Super Admin mặc định luôn phải ở trạng thái hoạt động.');
      return;
    }
    if (currentUserRole === 'ADMIN' && user.role !== 'EDITOR' && user.role !== 'USER') {
      alert('Bạn chỉ có quyền quản lý trạng thái tài khoản Thành Viên Phân Hệ (EDITOR).');
      return;
    }
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Lỗi cập nhật trạng thái');
      } else {
        fetchUsers();
      }
    } catch {
      alert('Lỗi mạng khi cập nhật trạng thái');
    }
  };

  const handleDeleteUser = async (user: AdminUserItem) => {
    if (user.username === 'trunglnm') {
      alert('Không thể xóa tài khoản Super Admin tối cao.');
      return;
    }
    if (!confirm(`Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản "${user.username}" (${user.fullName})?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Xóa tài khoản thất bại');
      } else {
        fetchUsers();
      }
    } catch {
      alert('Lỗi mạng khi xóa tài khoản');
    }
  };

  const openResetPasswordModal = (user: AdminUserItem) => {
    setSelectedUser(user);
    setNewPassword('');
    setConfirmPassword('');
    setResetForceChange(user.username.toLowerCase() !== 'trunglnm');
    setResetError(null);
    setResetSuccess(null);
    setIsResetPasswordModalOpen(true);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser || resetSubmitting) return;
    setResetError(null);
    setResetSuccess(null);

    const isBlankReset = newPassword.length === 0 && confirmPassword.length === 0;

    if (!isBlankReset) {
      if (newPassword.length < 6) {
        setResetError('Mật khẩu mới phải có tối thiểu 6 ký tự (hoặc để trống cả 2 ô để đặt mật khẩu Blank).');
        return;
      }
      if (newPassword !== confirmPassword) {
        setResetError('Mật khẩu xác nhận không khớp.');
        return;
      }
    }

    setResetSubmitting(true);
    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newPassword: isBlankReset ? '' : newPassword,
          mustChangePassword: isBlankReset ? true : resetForceChange,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResetError(data.error || 'Đặt lại mật khẩu thất bại.');
      } else {
        setResetSuccess(
          isBlankReset
            ? 'Đã đặt mật khẩu trống (Blank) thành công!'
            : 'Đặt lại mật khẩu thành công!'
        );
        setRecentHandover({
          fullName: selectedUser.fullName,
          username: selectedUser.username,
          email: selectedUser.email,
          password: isBlankReset ? '' : newPassword,
          hasBlankPassword: isBlankReset,
          role: selectedUser.role,
          permissions: selectedUser.permissions,
          displayLabel: selectedUser.displayLabel,
        });
        fetchUsers();
        setTimeout(() => {
          setIsResetPasswordModalOpen(false);
          setSelectedUser(null);
        }, 800);
      }
    } catch {
      setResetError('Lỗi mạng khi đặt lại mật khẩu.');
    } finally {
      setResetSubmitting(false);
    }
  };

  const canManageTarget = (user: AdminUserItem) => {
    if (user.username === 'trunglnm') return currentUsername === 'trunglnm';
    if (currentUserRole === 'SUPER_ADMIN') return true;
    return user.role === 'EDITOR' || user.role === 'USER';
  };

  const isOwnerTrunglnm = currentUsername.trim().toLowerCase() === 'trunglnm';

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Phân Quyền Theo Phân Hệ • Nhóm 7 Thành Viên</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#1C1917] mt-1">
            Quản Trị Người Dùng &amp; Phân Quyền CMS
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] font-light mt-0.5">
            Cấp quyền chuyên trách cho từng thành viên theo 6 phân hệ và sao chép thông tin đăng nhập gửi Zalo chỉ trong 1 chạm.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsUsernameEdited(false);
            setIsEmailEdited(false);
            setFormMustChangePassword(true);
            setIsCreateModalOpen(true);
          }}
          className="self-start md:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider transition-colors shadow-sm cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Thêm Thành Viên Mới</span>
        </button>
      </div>

      {/* TAB BAR: CMS STAFF + REGISTERED CUSTOMERS (+ SUPER ADMIN AUDIT LOGS) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('USERS')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'USERS'
              ? 'bg-[#1C1917] text-[#FAF7F2]'
              : 'bg-white border border-stone-200 text-stone-600 hover:text-stone-900'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Thành Viên CMS ({users.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('CUSTOMERS')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'CUSTOMERS'
              ? 'bg-[#1C1917] text-[#FAF7F2]'
              : 'bg-white border border-stone-200 text-stone-600 hover:text-stone-900'
          }`}
        >
          <Users className="w-4 h-4 text-[#A68256]" />
          <span>Khách Hàng Đăng Ký (Customer)</span>
        </button>

        {isOwnerTrunglnm && (
          <button
            type="button"
            onClick={() => setActiveTab('AUDIT_LOGS')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'AUDIT_LOGS'
                ? 'bg-[#1C1917] text-[#FAF7F2]'
                : 'bg-white border border-stone-200 text-stone-600 hover:text-stone-900'
            }`}
          >
            <History className="w-4 h-4 text-[#A68256]" />
            <span>Nhật Ký Đăng Nhập</span>
          </button>
        )}
      </div>

      {isOwnerTrunglnm && activeTab === 'AUDIT_LOGS' ? (
        <LoginAuditLogPanel />
      ) : activeTab === 'CUSTOMERS' ? (
        <AdminCustomersPanel />
      ) : (
      <>

      {/* RECENT CREDENTIALS HANDOVER BANNER */}
      {recentHandover && (
        <div className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/40 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#A68256] font-semibold">
              <Aperture className="w-3.5 h-3.5" />
              <span>Sẵn Sàng Bàn Giao Tài Khoản Qua Zalo</span>
            </div>
            <p className="text-sm font-medium text-[#1C1917]">
              {recentHandover.fullName} — <code className="font-mono text-xs bg-[#F3EDE4] px-1.5 py-0.5 rounded">{recentHandover.username}</code>
              {recentHandover.hasBlankPassword ? (
                <>
                  {' • '}Mật khẩu:{' '}
                  <code className="font-mono text-xs bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-amber-900">
                    Trống (Blank — tự tạo khi đăng nhập)
                  </code>
                </>
              ) : recentHandover.password ? (
                <>
                  {' • '}Mật khẩu tạm:{' '}
                  <code className="font-mono text-xs bg-[#F3EDE4] px-1.5 py-0.5 rounded text-[#8B1E1E]">
                    {recentHandover.password}
                  </code>
                </>
              ) : null}
            </p>
            <p className="text-xs text-[#57534E]">
              {recentHandover.role === 'ADMIN' || recentHandover.role === 'SUPER_ADMIN'
                ? 'Toàn quyền Quản Trị Tổng'
                : `Phân hệ: ${recentHandover.permissions.map((p) => MODULE_PRESET_MAP[p]?.label).join(', ')}`}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => copyCredentials(recentHandover, 'recent-banner')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {copiedId === 'recent-banner' ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Đã Copy Gửi Zalo!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>📋 Copy Thông Tin Đăng Nhập</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setRecentHandover(null)}
              aria-label="Đóng thông báo bàn giao"
              className="p-2 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 6 MODULE PRESETS QUICK OVERVIEW STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {MODULE_PRESETS.map((preset) => {
          const count = users.filter(
            (u) => (u.role === 'EDITOR' || u.role === 'USER') && u.permissions.includes(preset.id)
          ).length;
          return (
            <div
              key={preset.id}
              className="rounded-xl bg-white border border-stone-200/80 p-3 flex flex-col justify-between gap-1.5"
            >
              <span className="text-[11px] font-semibold text-[#1C1917]">{preset.label}</span>
              <span className="text-[10px] text-stone-500">
                {count > 0 ? `${count} thành viên phụ trách` : 'Chưa gán riêng'}
              </span>
            </div>
          );
        })}
      </div>

      {/* USERS TABLE */}
      {error ? (
        <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2.5">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : loading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-sm text-stone-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#A68256]" />
          <span>Đang tải danh sách thành viên...</span>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-[#FAF7F2] text-[11px] uppercase tracking-wider text-stone-500">
                  <th className="py-3.5 px-5 font-semibold">Thành Viên</th>
                  <th className="py-3.5 px-4 font-semibold">Vai Trò &amp; Phân Hệ</th>
                  <th className="py-3.5 px-4 font-semibold">Trạng Thái</th>
                  <th className="py-3.5 px-4 font-semibold">Đăng Nhập Gần Nhất</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {users.map((user) => {
                  const isMaster = user.role === 'SUPER_ADMIN' || user.role === 'ADMIN';
                  const manageable = canManageTarget(user);

                  return (
                    <tr key={user.id} className="hover:bg-[#FAF7F2]/50 transition-colors">
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#1C1917] text-[#D4B996] font-serif font-semibold text-xs flex items-center justify-center shrink-0">
                            {user.fullName
                              .split(' ')
                              .map((n) => n[0])
                              .join('')
                              .slice(-2)
                              .toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-[#1C1917] text-sm leading-tight">
                              {user.fullName}
                            </p>
                            <p className="text-[11px] text-stone-500 font-mono mt-0.5">
                              @{user.username}
                              {user.email ? ` • ${user.email}` : ''}
                            </p>
                            {user.displayLabel && (
                              <p className="text-[11px] text-[#A68256] mt-0.5 font-medium">
                                {user.displayLabel}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="space-y-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                              user.role === 'SUPER_ADMIN'
                                ? 'bg-amber-50 text-amber-900 border-amber-300'
                                : user.role === 'ADMIN'
                                  ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                                  : 'bg-[#F3EDE4] text-[#856740] border-[#A68256]/35'
                            }`}
                          >
                            {user.role === 'SUPER_ADMIN' && <Crown className="w-3 h-3" />}
                            {user.role === 'SUPER_ADMIN'
                              ? 'Super Admin'
                              : user.role === 'ADMIN'
                                ? 'Quản Trị Tổng (ADMIN)'
                                : 'Thành Viên (EDITOR)'}
                          </span>

                          {isMaster ? (
                            <p className="text-[11px] text-stone-500">Toàn quyền tất cả phân hệ</p>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {user.permissions.length > 0 ? (
                                user.permissions.map((perm) => {
                                  const preset = MODULE_PRESET_MAP[perm];
                                  return (
                                    <span
                                      key={perm}
                                      className={`px-2 py-0.5 rounded-md border text-[10px] font-medium ${preset.colorClass}`}
                                    >
                                      {preset.label}
                                    </span>
                                  );
                                })
                              ) : (
                                <span className="text-[11px] text-stone-400 italic">
                                  Chưa gán phân hệ
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex flex-col items-start gap-1.5">
                          <button
                            type="button"
                            disabled={!manageable}
                            onClick={() => handleToggleActive(user)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                              user.isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-stone-100 text-stone-500 border-stone-200'
                            } ${manageable ? 'cursor-pointer hover:opacity-80' : 'opacity-60 cursor-not-allowed'}`}
                          >
                            {user.isActive ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Hoạt động</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Đã khóa</span>
                              </>
                            )}
                          </button>

                          {user.hasBlankPassword ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-medium">
                              <KeyRound className="w-2.5 h-2.5" />
                              <span>Mật khẩu trống (Blank)</span>
                            </span>
                          ) : user.mustChangePassword ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-medium">
                              <KeyRound className="w-2.5 h-2.5" />
                              <span>Chờ đổi MK lần đầu</span>
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-stone-500">
                        <span className="inline-flex items-center gap-1.5 text-[11px]">
                          <Clock className="w-3.5 h-3.5 text-stone-400" />
                          {user.lastLoginAt
                            ? new Date(user.lastLoginAt).toLocaleString('vi-VN')
                            : 'Chưa đăng nhập'}
                        </span>
                      </td>

                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              copyCredentials(
                                {
                                  fullName: user.fullName,
                                  username: user.username,
                                  email: user.email,
                                  hasBlankPassword: user.hasBlankPassword,
                                  role: user.role,
                                  permissions: user.permissions,
                                  displayLabel: user.displayLabel,
                                },
                                user.id
                              )
                            }
                            title="Copy thông tin đăng nhập gửi Zalo"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#A68256]/30 text-[#1C1917] text-[11px] font-medium transition-colors cursor-pointer"
                          >
                            {copiedId === user.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-emerald-700">Đã Copy</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[#A68256]" />
                                <span className="hidden xl:inline">Copy Login</span>
                              </>
                            )}
                          </button>

                          {manageable && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(user)}
                                title="Chỉnh sửa phân quyền"
                                className="p-1.5 rounded-lg text-stone-600 hover:text-[#1C1917] hover:bg-stone-100 transition-colors cursor-pointer"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openResetPasswordModal(user)}
                                title="Reset mật khẩu & bắt buộc đổi lại ở lần đăng nhập sau"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-amber-800 bg-amber-50/70 hover:bg-amber-100 border border-amber-200/70 text-[11px] font-medium transition-colors cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span className="hidden 2xl:inline">Reset MK &amp; Bắt Đổi Lại</span>
                              </button>
                              {user.username !== currentUsername && user.username !== 'trunglnm' && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(user)}
                                  title="Xóa tài khoản"
                                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </>
      )}

      {/* =====================================================================
          CREATE USER MODAL (WITH 6 ONE-CLICK PRESETS + CHECKBOXES)
      ===================================================================== */}
      {isCreateModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
        >
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden my-8">
            <div className="px-6 py-4 bg-[#1C1917] text-[#FAF7F2] flex items-center justify-between">
              <h3 className="font-serif text-lg font-normal">Thêm Thành Viên Mới</h3>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Họ &amp; Tên Thành Viên *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={formFullName}
                      onChange={(e) => handleFullNameChange(e.target.value)}
                      placeholder=""
                      className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:border-[#A68256]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Tên Đăng Nhập (Username) *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={formUsername}
                    onChange={(e) => handleUsernameChange(e.target.value)}
                    placeholder=""
                    className="w-full px-3 py-2.5 text-xs font-mono rounded-xl border border-stone-200 focus:outline-none focus:border-[#A68256]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Email Liên Hệ
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={formEmail}
                      onChange={(e) => handleEmailChange(e.target.value)}
                      placeholder=""
                      className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:border-[#A68256]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Mật Khẩu Tạm (Để trống nếu tạo mật khẩu Blank)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder=""
                      className="w-full pl-9 pr-3 py-2.5 text-xs font-mono rounded-xl border border-stone-200 focus:outline-none focus:border-[#A68256]"
                    />
                  </div>
                </div>
              </div>

              {/* ROLE SELECTOR */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-stone-700">
                  Cấp Bậc Vai Trò
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFormRole('EDITOR')}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      formRole === 'EDITOR'
                        ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                        : 'bg-[#FAF7F2] text-stone-700 border-stone-200 hover:border-[#A68256]'
                    }`}
                  >
                    <p className="text-xs font-semibold">Thành Viên Phân Hệ (EDITOR)</p>
                    <p className={`text-[11px] mt-0.5 ${formRole === 'EDITOR' ? 'text-stone-300' : 'text-stone-500'}`}>
                      Chỉ thấy và thao tác đúng phân hệ được cấp quyền + Kho Media.
                    </p>
                  </button>

                  {currentUserRole === 'SUPER_ADMIN' && (
                    <button
                      type="button"
                      onClick={() => setFormRole('ADMIN')}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        formRole === 'ADMIN'
                          ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                          : 'bg-[#FAF7F2] text-stone-700 border-stone-200 hover:border-[#A68256]'
                      }`}
                    >
                      <p className="text-xs font-semibold">Quản Trị Tổng (ADMIN)</p>
                      <p className={`text-[11px] mt-0.5 ${formRole === 'ADMIN' ? 'text-stone-300' : 'text-stone-500'}`}>
                        Toàn quyền tất cả 6 phân hệ, SEO, Fanpage và quản lý thành viên.
                      </p>
                    </button>
                  )}
                </div>
              </div>

              {/* 6 ONE-CLICK PRESETS + CHECKBOXES FOR EDITOR */}
              {formRole === 'EDITOR' && (
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#A68256]/25 p-4 space-y-4">
                  <div className="space-y-2">
                    <p className="text-[11px] uppercase tracking-wider font-semibold text-[#A68256]">
                      Chọn Nhanh 1-Click Theo 6 Vai Trò Nhóm
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {MODULE_PRESETS.map((preset) => {
                        const isSolePreset =
                          formPermissions.length === 1 && formPermissions[0] === preset.id;
                        return (
                          <button
                            key={`cp-${preset.id}`}
                            type="button"
                            onClick={() => applyCreatePreset(preset.id)}
                            className={`px-3 py-2 rounded-xl border text-left text-xs font-medium transition-all cursor-pointer ${
                              isSolePreset
                                ? 'bg-[#A68256] text-white border-[#A68256]'
                                : 'bg-white text-stone-700 border-stone-200 hover:border-[#A68256]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-[#A68256]/20">
                    <p className="text-[11px] font-semibold text-stone-700">
                      Hoặc kết hợp nhiều phân hệ (Checkbox chi tiết):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {MODULE_PRESETS.map((preset) => {
                        const checked = formPermissions.includes(preset.id);
                        return (
                          <label
                            key={`cc-${preset.id}`}
                            className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                              checked
                                ? 'bg-white border-[#A68256]'
                                : 'bg-white/60 border-stone-200/80 hover:bg-white'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCreatePermission(preset.id)}
                              className="mt-0.5 accent-[#A68256]"
                            />
                            <div>
                              <span className="block text-xs font-semibold text-[#1C1917]">
                                {preset.label}
                              </span>
                              <span className="block text-[10px] text-stone-500 leading-snug">
                                {preset.description}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Ghi Chú Vai Trò (Display Label)
                    </label>
                    <input
                      type="text"
                      value={formDisplayLabel}
                      onChange={(e) => setFormDisplayLabel(e.target.value)}
                      placeholder=""
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-stone-200 focus:outline-none focus:border-[#A68256]"
                    />
                  </div>
                </div>
              )}

              {/* MANDATORY FIRST-LOGIN PASSWORD CHANGE CHECKBOX */}
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formMustChangePassword}
                  onChange={(e) => setFormMustChangePassword(e.target.checked)}
                  className="accent-[#A68256]"
                />
                <span className="text-xs font-medium text-[#1C1917]">
                  Bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên
                </span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60"
                >
                  {createSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Tạo Tài Khoản</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          EDIT USER & PERMISSIONS MODAL
      ===================================================================== */}
      {isEditModalOpen && selectedUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
        >
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden my-8">
            <div className="px-6 py-4 bg-[#1C1917] text-[#FAF7F2] flex items-center justify-between">
              <div>
                <h3 className="font-serif text-lg font-normal">
                  Chỉnh Sửa Quyền — {selectedUser.fullName}
                </h3>
                <p className="text-[11px] text-stone-400 font-mono">@{selectedUser.username}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditUser} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Họ &amp; Tên
                  </label>
                  <input
                    type="text"
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:border-[#A68256]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:border-[#A68256]"
                  />
                </div>
              </div>

              {currentUserRole === 'SUPER_ADMIN' && selectedUser.username !== 'trunglnm' && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-stone-700">
                    Vai Trò Hệ Thống
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setEditRole('EDITOR')}
                      className={`p-3 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                        editRole === 'EDITOR' || editRole === 'USER'
                          ? 'bg-[#1C1917] text-white border-[#1C1917]'
                          : 'bg-[#FAF7F2] text-stone-700 border-stone-200'
                      }`}
                    >
                      Thành Viên Phân Hệ (EDITOR)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditRole('ADMIN')}
                      className={`p-3 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                        editRole === 'ADMIN'
                          ? 'bg-[#1C1917] text-white border-[#1C1917]'
                          : 'bg-[#FAF7F2] text-stone-700 border-stone-200'
                      }`}
                    >
                      Quản Trị Tổng (ADMIN)
                    </button>
                  </div>
                </div>
              )}

              {(editRole === 'EDITOR' || editRole === 'USER') && (
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#A68256]/25 p-4 space-y-4">
                  <div className="space-y-2">
                    <p className="text-[11px] uppercase tracking-wider font-semibold text-[#A68256]">
                      1-Click Preset 6 Phân Hệ
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {MODULE_PRESETS.map((preset) => {
                        const isSole =
                          editPermissions.length === 1 && editPermissions[0] === preset.id;
                        return (
                          <button
                            key={`ep-${preset.id}`}
                            type="button"
                            onClick={() => applyEditPreset(preset.id)}
                            className={`px-3 py-2 rounded-xl border text-left text-xs font-medium cursor-pointer ${
                              isSole
                                ? 'bg-[#A68256] text-white border-[#A68256]'
                                : 'bg-white text-stone-700 border-stone-200 hover:border-[#A68256]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3 border-t border-[#A68256]/20">
                    {MODULE_PRESETS.map((preset) => {
                      const checked = editPermissions.includes(preset.id);
                      return (
                        <label
                          key={`ec-${preset.id}`}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer ${
                            checked ? 'bg-white border-[#A68256]' : 'bg-white/60 border-stone-200/80'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleEditPermission(preset.id)}
                            className="mt-0.5 accent-[#A68256]"
                          />
                          <div>
                            <span className="block text-xs font-semibold text-[#1C1917]">
                              {preset.label}
                            </span>
                            <span className="block text-[10px] text-stone-500">
                              {preset.description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Ghi Chú Vai Trò (Display Label)
                    </label>
                    <input
                      type="text"
                      value={editDisplayLabel}
                      onChange={(e) => setEditDisplayLabel(e.target.value)}
                      placeholder="VD: Phụ trách Cẩm Nang Cưới"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-stone-200 focus:outline-none focus:border-[#A68256]"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60"
                >
                  {editSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Lưu Phân Quyền</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          RESET PASSWORD MODAL
      ===================================================================== */}
      {isResetPasswordModalOpen && selectedUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden">
            <div className="px-6 py-4 bg-[#1C1917] text-[#FAF7F2] flex items-center justify-between">
              <div>
                <h3 className="font-serif text-lg font-normal">Đặt Lại Mật Khẩu</h3>
                <p className="text-[11px] text-stone-400 font-mono">@{selectedUser.username}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsResetPasswordModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="p-6 space-y-4">
              {resetError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                  {resetError}
                </div>
              )}
              {resetSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">
                  {resetSuccess}
                </div>
              )}

              {selectedUser.username.toLowerCase() !== 'trunglnm' && (
                <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25">
                  <span className="text-[11px] text-[#57534E]">
                    Hoặc xóa mật khẩu để thành viên tự tạo khi đăng nhập:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPassword('');
                      setConfirmPassword('');
                      setResetForceChange(true);
                      setResetError(null);
                    }}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-[#A68256] hover:bg-[#8E6D45] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    Đặt Mật Khẩu Trống (Blank)
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Mật Khẩu Mới (Để trống nếu muốn đặt mật khẩu Blank)
                </label>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs font-mono rounded-xl border border-stone-200 focus:outline-none focus:border-[#A68256]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Nhập Lại Mật Khẩu Mới
                </label>
                <input
                  type="text"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs font-mono rounded-xl border border-stone-200 focus:outline-none focus:border-[#A68256]"
                />
              </div>

              {selectedUser.username.toLowerCase() !== 'trunglnm' && (
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resetForceChange}
                    onChange={(e) => setResetForceChange(e.target.checked)}
                    className="accent-[#A68256]"
                  />
                  <span className="text-xs font-medium text-[#1C1917]">
                    Bắt buộc thành viên đổi mật khẩu ở lần đăng nhập tiếp theo
                  </span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsResetPasswordModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={resetSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {resetSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Cập Nhật Mật Khẩu</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
