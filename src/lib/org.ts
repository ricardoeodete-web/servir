import type { Department, DepartmentSettings, Settings } from '../types';

/** Configurações efetivas de um departamento (o que não foi definido herda do global). */
export function deptSettings(
  department: Department | undefined,
  global: Settings,
): DepartmentSettings {
  const own = department?.settings ?? {};
  return {
    allowSwaps: own.allowSwaps ?? global.allowSwaps,
    swapDays: own.swapDays ?? Math.max(0, Math.round(global.swapNoticeHours / 24)),
    notifyLeadersSwap: own.notifyLeadersSwap ?? true,
    autoConfirm: own.autoConfirm ?? global.autoConfirm,
    notifySetlistChanges: own.notifySetlistChanges ?? false,
    showMusicMenu: own.showMusicMenu ?? true,
    notifyAvailability: own.notifyAvailability ?? true,
    notifyReminders: own.notifyReminders ?? true,
  };
}
