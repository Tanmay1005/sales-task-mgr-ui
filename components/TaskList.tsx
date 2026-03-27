import { TaskItem } from './TaskItem';
import type { Task } from '@/lib/schemas';

interface TaskListProps {
  tasks: Task[];
}

export function TaskList({ tasks }: TaskListProps) {
  return (
    <ul role="list" className="mt-4 space-y-2">
      {tasks.map((task) => (
        <li key={task.id}>
          <TaskItem task={task} />
        </li>
      ))}
    </ul>
  );
}
