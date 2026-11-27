import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import {
  CustomerBottomNavigation,
  type CustomerTabKey,
} from '../../../src/components/CustomerBottomNavigation';

export default function CustomerTabsLayout() {
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
      }}
      tabBar={(props: any) => {
        const routeName = props?.state?.routes?.[props?.state?.index]?.name as CustomerTabKey;
        return (
          <CustomerBottomNavigation
            activeTab={routeName || 'index'}
            onTabPress={(tab) => {
              if (props?.navigation?.navigate) {
                props.navigation.navigate(tab.key);
              } else {
                router.navigate(tab.route as never);
              }
            }}
          />
        );
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: 'Bookings',
        }}
      />
      <Tabs.Screen
        name="help"
        options={{
          title: 'Help',
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
        }}
      />
    </Tabs>
  );
}
