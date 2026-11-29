import { Tabs, usePathname, useRouter } from 'expo-router';
import React from 'react';
import { AnimatedTabBar } from '@/components/AnimatedTabBar';

export default function TabLayout() {
  const pathname = usePathname();
  const router = useRouter();
  const active = pathname.includes('/chat') ? 'chat'
    : pathname.includes('/documents') ? 'documents'
    : pathname.includes('/settings') ? 'settings'
    : 'home';

  return (
    <Tabs
      screenOptions={{ headerShown: false, tabBarStyle: { display: 'none' } }}
      tabBar={() => (
        <AnimatedTabBar
          active={active}
          onNavigate={(route) => router.navigate(`/(tabs)/${route}` as never)}
        />
      )}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="chat" />
      <Tabs.Screen name="documents" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
