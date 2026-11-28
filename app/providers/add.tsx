import React from 'react';
import { Screen } from '@/components/Screen';
import { AppBar } from '@/components/AppBar';
import { ProviderForm } from '@/components/ProviderForm';

export default function AddProvider() {
  return (
    <Screen>
      <AppBar title="Add provider" />
      <ProviderForm />
    </Screen>
  );
}
