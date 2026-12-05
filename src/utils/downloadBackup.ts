import { exportAllData } from '@/store/persistence';
import { recordBackup } from '@/utils/updateCheck';

/** One-shot JSON dump of all local app data into the browser Downloads folder. */
export async function downloadFullBackup(): Promise<void> {
  const data = await exportAllData();
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `resume-editor-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 4000);
  recordBackup();
}
