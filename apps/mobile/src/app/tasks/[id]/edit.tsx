import { useLocalSearchParams } from 'expo-router';
import { EditTaskScreen } from '@/screens/task-form';

export default function EditTaskRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditTaskScreen id={id} />;
}
