import { useLocalSearchParams } from 'expo-router';
import { TaskDetailScreen } from '@/screens/task-detail';

export default function TaskDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TaskDetailScreen id={id} />;
}
