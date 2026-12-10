import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

// Screens
import HomeScreen from '../screens/HomeScreen';
import TreeScreen from '../screens/TreeScreen';
import ProfileScreen from '../screens/ProfileScreen';
import DashboardScreen from '../screens/DashboardScreen';
import SearchScreen from '../screens/SearchScreen';
import RelationshipFinderScreen from '../screens/RelationshipFinderScreen';
import SettingsScreen from '../screens/SettingsScreen';

export type RootStackParamList = {
  Home: undefined;
  Tree: undefined;
  Profile: { personId: string };
  Dashboard: undefined;
  Search: undefined;
  RelationshipFinder: undefined;
  Settings: undefined;
};

const Drawer = createDrawerNavigator<RootStackParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function DrawerNavigator() {
  return (
    <Drawer.Navigator
      initialRouteName="Home"
      screenOptions={{
        drawerStyle: {
          backgroundColor: '#1a2b3f',
        },
        drawerActiveTintColor: '#d4af37',
        drawerInactiveTintColor: '#ffffff',
        headerStyle: {
          backgroundColor: '#1a2b3f',
        },
        headerTintColor: '#ffffff',
      }}
    >
      <Drawer.Screen 
        name="Home" 
        component={HomeScreen}
        options={{ title: 'Our Family Tree' }}
      />
      <Drawer.Screen 
        name="Tree" 
        component={TreeScreen}
        options={{ title: 'Family Tree' }}
      />
      <Drawer.Screen 
        name="Dashboard" 
        component={DashboardScreen}
        options={{ title: 'Dashboard' }}
      />
      <Drawer.Screen 
        name="Search" 
        component={SearchScreen}
        options={{ title: 'Search Family' }}
      />
      <Drawer.Screen 
        name="RelationshipFinder" 
        component={RelationshipFinderScreen}
        options={{ title: 'Find Relationship' }}
      />
      <Drawer.Screen 
        name="Settings" 
        component={SettingsScreen}
        options={{ title: 'Settings' }}
      />
    </Drawer.Navigator>
  );
}

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Home" component={DrawerNavigator} />
        <Stack.Screen 
          name="Profile" 
          component={ProfileScreen}
          options={{ 
            headerShown: true,
            title: 'Profile',
            headerStyle: {
              backgroundColor: '#1a2b3f',
            },
            headerTintColor: '#ffffff',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
