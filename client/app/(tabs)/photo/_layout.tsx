import { Stack } from 'expo-router/stack';

export default function PhotoLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen 
        name="question-generator" 
        options={{
          headerShown: true,
          title: '生成练习题',
          presentation: 'card',
        }}
      />
    </Stack>
  );
}
