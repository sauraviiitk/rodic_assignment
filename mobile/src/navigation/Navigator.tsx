import { NavigationContainer } from '@react-navigation/native';
import React from 'react';
import { StackNavigator } from './StackNavigator';

export const Navigator: React.FC = () => {
  return (
    <NavigationContainer>
      <StackNavigator />
    </NavigationContainer>
  );
};
