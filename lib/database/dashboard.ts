import { getDb } from '../db';

interface DashboardTask {
  id: string;
  title: string;
  owner: string | null;
  due_date: string | null;
  status: string;
  opportunity_id: string;
  opportunity_name: string;
  days_overdue?: number;
}

export interface DashboardData {
  overdueTasks: DashboardTask[];
  thisWeekTasks: DashboardTask[];
  unscheduledTasks: DashboardTask[];
}

export function getDashboardTasks(sellerId: string): DashboardData {
  const db = getDb();
  const today = new Date().toISOString().split('T')[0];

  // Calculate end of week (Sunday)
  const now = new Date();
  const dayOfWeek = now.getDay();
  const endOfWeek = new Date(now);
  endOfWeek.setDate(now.getDate() + (7 - dayOfWeek));
  const endOfWeekStr = endOfWeek.toISOString().split('T')[0];

  // Single query to get all open/in_progress tasks for this seller's opportunities
  const allTasks = db.prepare(`
    SELECT t.id, t.title, t.owner, t.due_date, t.status,
           o.id as opportunity_id, o.name as opportunity_name
    FROM tasks t
    JOIN opportunities o ON t.opportunity_id = o.id
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
      AND t.status IN ('open', 'in_progress')
    ORDER BY t.due_date ASC, t.created_at ASC
  `).all(sellerId) as DashboardTask[];

  const overdueTasks: DashboardTask[] = [];
  const thisWeekTasks: DashboardTask[] = [];
  const unscheduledTasks: DashboardTask[] = [];

  for (const task of allTasks) {
    if (!task.due_date) {
      unscheduledTasks.push(task);
    } else if (task.due_date < today) {
      const dueDate = new Date(task.due_date);
      const todayDate = new Date(today);
      const diffDays = Math.floor((todayDate.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
      overdueTasks.push({ ...task, days_overdue: diffDays });
    } else if (task.due_date <= endOfWeekStr) {
      thisWeekTasks.push(task);
    }
  }

  return { overdueTasks, thisWeekTasks, unscheduledTasks };
}
