import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar } from 'react-native';

import HomeScreen from './src/screens/HomeScreen';
import EnrollScreen from './src/screens/EnrollScreen';
import AuthScreen from './src/screens/AuthScreen';
import RecordsScreen from './src/screens/RecordsScreen';
import SyncScreen from './src/screens/SyncScreen';

import { initDatabase } from './src/utils/database';

const Stack = createStackNavigator();

export default function App() {
  useEffect(() => {
    initDatabase();
  }, []);

  return (
    <NavigationContainer>
      <StatusBar barStyle="light-content" backgroundColor="#1A3C6E" />
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerStyle: { backgroundColor: '#1A3C6E' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: 'bold', fontSize: 18 },
        }}
      >
        <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'SecureFace Offline' }} />
        <Stack.Screen name="Enroll" component={EnrollScreen} options={{ title: 'Enroll Personnel' }} />
        <Stack.Screen name="Auth" component={AuthScreen} options={{ title: 'Authenticate' }} />
        <Stack.Screen name="Records" component={RecordsScreen} options={{ title: 'Attendance Records' }} />
        <Stack.Screen name="Sync" component={SyncScreen} options={{ title: 'Sync & Purge' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
