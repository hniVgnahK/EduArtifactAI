import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardTopBar from '../../components/layout/DashboardTopBar';
import { apiService } from '../../services/api';
import type { AdminStatus, AdminUser, TemplateSetting } from '../../types/gameSession';

export default function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [templates, setTemplates] = useState<TemplateSetting[]>([]);
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    try { const [accounts, settings, health] = await Promise.all([apiService.getAdminUsers(query, page), apiService.getTemplates(), apiService.getAdminStatus()]); setUsers(accounts.content); setTotalPages(accounts.totalPages); setTemplates(settings); setStatus(health); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Không tải được dữ liệu'); }
  }, [query, page]);
  useEffect(() => { void Promise.resolve().then(refresh); }, [refresh]);
  useEffect(() => { const timer = setInterval(() => { void apiService.getAdminStatus().then(setStatus).catch(() => setMessage('Không kết nối được hệ thống')); }, 10000); return () => clearInterval(timer); }, []);
  const saveUser = async (user: AdminUser) => {
    setBusy(true); setMessage('');
    try { await apiService.updateAdminUser(user); setMessage('Đã cập nhật tài khoản'); await refresh(); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Không lưu được tài khoản'); }
    finally { setBusy(false); }
  };
  const saveTemplate = async (setting: TemplateSetting) => {
    setBusy(true); setMessage('');
    try { await apiService.updateTemplate(setting); setMessage('Đã lưu cấu hình cho game tạo mới'); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Không lưu được template'); }
    finally { setBusy(false); }
  };
  const input = 'rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-on-surface';
  return <div className="min-h-screen bg-surface text-on-surface">
    <DashboardTopBar title="Quản trị hệ thống" icon={<span className="material-symbols-outlined text-on-primary">admin_panel_settings</span>} rightContent={<Link className="text-primary underline" to="/analytics">Báo cáo toàn hệ thống</Link>} />
    <main className="mx-auto max-w-7xl space-y-8 px-4 pb-12 pt-28 sm:px-6">
      {message && <p role="status" className="rounded-xl bg-primary-fixed p-4">{message}</p>}
      <section><h1 className="mb-4 font-rubik text-headline-md">Trạng thái vận hành</h1>
        {status && <><div className="flex flex-wrap gap-6 font-jakarta"><span>{status.users} tài khoản</span><span>{status.artifacts} game</span><span>{status.rooms} phòng</span><span>{status.activeRooms} phòng đang chơi</span><span>Database: {status.databaseAvailable ? 'kết nối' : 'lỗi'}</span><span>AI service: {status.aiAvailable ? 'kết nối' : 'không kết nối'}</span></div>
          <div className="mt-4 rounded-2xl bg-surface-container-lowest p-5"><p>API key: {status.ai.keyConfigured ? 'đã cấu hình' : 'chưa xác nhận'}. Model: {status.ai.model || 'chưa xác nhận'}.</p><p className="mt-2 text-sm text-on-surface-variant">Key được quản lý qua biến môi trường của AI service. Kết nối dịch vụ không đồng nghĩa key đã được Gemini chấp nhận.</p><p className="mt-2 text-sm">Từ khi AI service khởi động: {status.ai.requests || 0} lượt gọi, {status.ai.failures || 0} lỗi, trung bình {Math.round(status.ai.averageGenerationMs || 0)} ms/lượt.</p></div></>}
      </section>
      <section><h2 className="mb-4 font-rubik text-headline-md">Tài khoản</h2>
        <form className="mb-4 flex gap-3" onSubmit={event => { event.preventDefault(); setPage(0); setQuery(search); }}><input aria-label="Tìm tài khoản" value={search} onChange={event => setSearch(event.target.value)} className={`${input} flex-1`} placeholder="Email hoặc tên" /><button className="rounded-xl bg-primary-container px-5 text-on-primary">Tìm</button></form>
        <div className="space-y-3">{users.map(user => <div key={user.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-container-lowest p-4"><div className="min-w-48 flex-1"><p className="font-rubik">{user.username}</p><p className="text-sm text-on-surface-variant">{user.email}</p></div><label>
          Vai trò <select aria-label={`Vai trò ${user.username}`} className={input} value={user.role} onChange={event => setUsers(previous => previous.map(item => item.id === user.id ? { ...item, role: event.target.value as AdminUser['role'] } : item))}>
            <option value="EDUCATOR">Người tạo trò chơi</option>
            <option value="ADMIN">Admin</option>
          </select>
        </label><label className="flex items-center gap-2"><input type="checkbox" checked={user.enabled} onChange={event => setUsers(previous => previous.map(item => item.id === user.id ? { ...item, enabled: event.target.checked } : item))} />Được hoạt động</label><button disabled={busy} className="rounded-xl bg-primary-container px-4 py-3 text-on-primary disabled:opacity-50" onClick={() => void saveUser(user)}>Lưu</button></div>)}</div>
        <div className="mt-4 flex gap-4"><button disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</button><span>{page + 1}/{Math.max(1, totalPages)}</span><button disabled={page + 1 >= totalPages} onClick={() => setPage(page + 1)}>Trang sau</button></div>
      </section>
      <section><h2 className="mb-4 font-rubik text-headline-md">Template và giá trị mặc định</h2><p className="mb-4 text-sm text-on-surface-variant">Áp dụng cho game mới; phòng đã tạo giữ nguyên đề và cấu hình.</p><div className="space-y-4">{templates.map((template, index) => <div key={template.artifactType} className="flex flex-wrap items-center gap-4 rounded-2xl bg-surface-container-lowest p-4"><h3 className="min-w-40 font-rubik">{template.artifactType}</h3><label className="flex items-center gap-2"><input type="checkbox" checked={template.enabled} onChange={event => setTemplates(previous => previous.map((item, i) => i === index ? { ...item, enabled: event.target.checked } : item))} />Cho phép tạo</label><label>Số mục <input aria-label={`Số mục ${template.artifactType}`} type="number" min={template.artifactType === 'SPEED_QUIZ' ? 1 : 2} max={50} value={template.defaultCount} onChange={event => setTemplates(previous => previous.map((item, i) => i === index ? { ...item, defaultCount: Number(event.target.value) } : item))} className={`${input} w-20`} /></label><label>Giây <input aria-label={`Thời gian ${template.artifactType}`} type="number" min={template.artifactType === 'SPEED_QUIZ' ? 5 : 30} max={template.artifactType === 'SPEED_QUIZ' ? 120 : 600} value={template.defaultSeconds} onChange={event => setTemplates(previous => previous.map((item, i) => i === index ? { ...item, defaultSeconds: Number(event.target.value) } : item))} className={`${input} w-24`} /></label><button disabled={busy} className="rounded-xl bg-primary-container px-4 py-3 text-on-primary disabled:opacity-50" onClick={() => void saveTemplate(template)}>Lưu template</button></div>)}</div></section>
    </main>
  </div>;
}
