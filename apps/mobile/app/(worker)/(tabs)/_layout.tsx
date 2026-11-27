import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import {
  WorkerBottomNavigation,
  type WorkerTabKey,
} from '../../../src/components/WorkerBottomNavigation';
import { useWorkerOffersQuery } from '../../../src/hooks/useWorkerQueries';
import { useAuth } from '../../../src/hooks/useAuth';

export default function WorkerTabsLayout() {
  const router = useRouter();
  const { isWorkerApproved } = useAuth();
  const { data: offersResult } = useWorkerOffersQuery(isWorkerApproved);
  const offersCount = offersResult?.items?.length ?? 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
      }}
      tabBar={(props: any) => {
        const routeName = props?.state?.routes?.[props?.state?.index]?.name as WorkerTabKey;
        return (
          <WorkerBottomNavigation
            activeTab={routeName || 'dashboard'}
            offersBadgeCount={offersCount}
            onTabPress={(tab) => {
              if (props?.navigation?.navigate) {
                props.navigation.navigate(tab.key === 'dashboard' ? 'index' : tab.key);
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
          title: 'Dashboard',
        }}
      />
      <Tabs.Screen
        name="offers"
        options={{
          title: 'Offers',
        }}
      />
      <Tabs.Screen
        name="jobs"
        options={{
          title: 'My Jobs',
        }}
      />
      <Tabs.Screen
        name="availability"
        options={{
          title: 'Availability',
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
