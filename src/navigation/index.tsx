// src/navigation/index.tsx

import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Home, TrendingUp, CreditCard, Settings, Receipt, RefreshCw } from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { useTheme, Colors, FontSize, FontWeight } from '../theme';

import AuthScreen from '../screens/AuthScreen';
import DashboardScreen from '../screens/DashboardScreen';
import RendasScreen from '../screens/RendasScreen';
import CartoesScreen from '../screens/CartoesScreen';
import ConfiguracoesScreen from '../screens/ConfiguracoesScreen';
import DespesasScreen from '../screens/DespesasScreen';
import NovaTransacaoScreen from '../screens/NovaTransacaoScreen';
import NovaRendaTransacaoScreen from '../screens/NovaRendaTransacaoScreen';
import RepetirGastoScreen from '../screens/RepetirGastoScreen';
import DetalheTransacaoScreen from '../screens/DetalheTransacaoScreen';
import RecorrentesScreen from '../screens/RecorrentesScreen';
import MetasScreen from '../screens/MetasScreen';
import ReservasScreen from '../screens/ReservasScreen';
import BalancoScreen from '../screens/BalancoScreen';
import ImportarExtratoScreen from '../screens/ImportarExtratoScreen';
import RelatorioEmailScreen from '../screens/RelatorioEmailScreen';
import MultiploGruposScreen from '../screens/MultiploGruposScreen';

import { Transacao } from '../types';

export type RootStackParamList = {
  MainTabs: undefined;
  NovaTransacao: { tipo?: 'despesa' };
  NovaRendaTransacao: undefined;
  RepetirGasto: undefined;
  DetalheTransacao: { transacao: Transacao };
  Metas: undefined;
  Reservas: undefined;
  Balanco: undefined;
  ImportarExtrato: undefined;
  RelatorioEmail: undefined;
  MultiploGrupos: undefined;
};

export type TabParamList = {
  Inicio: undefined;
  Despesas: undefined;
  Rendas: undefined;
  Recorrentes: undefined;
  Cartoes: undefined;
  Configuracoes: undefined;
};

const Tab = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function MainTabs() {
  const { Colors } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.background,
          borderTopWidth: 1, borderTopColor: Colors.border,
          height: 64, paddingBottom: 8, paddingTop: 8,
          elevation: 8,
          shadowColor: Colors.shadowMedium,
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 1, shadowRadius: 8,
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarLabelStyle: styles.tabLabel,
        tabBarScrollEnabled: true,
        tabBarIcon: ({ focused, color }) => {
          const size = 22;
          const sw = focused ? 2.2 : 1.7;
          if (route.name === 'Inicio')        return <Home       size={size} color={color} strokeWidth={sw} />;
          if (route.name === 'Despesas')      return <Receipt    size={size} color={color} strokeWidth={sw} />;
          if (route.name === 'Rendas')        return <TrendingUp size={size} color={color} strokeWidth={sw} />;
          if (route.name === 'Recorrentes')   return <RefreshCw  size={size} color={color} strokeWidth={sw} />;
          if (route.name === 'Cartoes')       return <CreditCard size={size} color={color} strokeWidth={sw} />;
          if (route.name === 'Configuracoes') return <Settings   size={size} color={color} strokeWidth={sw} />;
          return null;
        },
      })}>
      <Tab.Screen name="Inicio"        component={DashboardScreen}    options={{ tabBarLabel: 'Início' }} />
      <Tab.Screen name="Despesas"      component={DespesasScreen}     options={{ tabBarLabel: 'Despesas' }} />
      <Tab.Screen name="Rendas"        component={RendasScreen}       options={{ tabBarLabel: 'Rendas' }} />
      <Tab.Screen name="Recorrentes"   component={RecorrentesScreen}  options={{ tabBarLabel: 'Recorrentes' }} />
      <Tab.Screen name="Cartoes"       component={CartoesScreen}      options={{ tabBarLabel: 'Cartões' }} />
      <Tab.Screen name="Configuracoes" component={ConfiguracoesScreen} options={{ tabBarLabel: 'Config.' }} />
    </Tab.Navigator>
  );
}

function AppAutenticado() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs"        component={MainTabs} />
      <Stack.Screen name="NovaTransacao"      component={NovaTransacaoScreen}      options={{ presentation: 'modal' }} />
      <Stack.Screen name="NovaRendaTransacao" component={NovaRendaTransacaoScreen} options={{ presentation: 'modal' }} />
      <Stack.Screen name="RepetirGasto"       component={RepetirGastoScreen}       options={{ presentation: 'modal' }} />
      <Stack.Screen name="DetalheTransacao"   component={DetalheTransacaoScreen}   options={{ presentation: 'modal' }} />
      <Stack.Screen name="Metas"              component={MetasScreen}              options={{ presentation: 'modal' }} />
      <Stack.Screen name="Reservas"           component={ReservasScreen}           options={{ presentation: 'modal' }} />
      <Stack.Screen name="Balanco"            component={BalancoScreen}            options={{ presentation: 'modal' }} />
      <Stack.Screen name="ImportarExtrato"    component={ImportarExtratoScreen}    options={{ presentation: 'modal' }} />
      <Stack.Screen name="RelatorioEmail"     component={RelatorioEmailScreen}     options={{ presentation: 'modal' }} />
      <Stack.Screen name="MultiploGrupos"     component={MultiploGruposScreen}     options={{ presentation: 'modal' }} />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  const { sessao, carregandoAuth } = useApp();
  const { Colors } = useTheme();

  if (carregandoAuth) {
    return (
      <View style={[styles.loading, { backgroundColor: Colors.background }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {sessao ? <AppAutenticado /> : <AuthScreen />}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontSize: FontSize.xs, fontWeight: FontWeight.medium, marginTop: 2 },
});
