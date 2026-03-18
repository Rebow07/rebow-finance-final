// src/screens/AuthScreen.tsx

import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator,
  KeyboardAvoidingView, Platform, ScrollView,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Mail, Lock, Eye, EyeOff, ArrowRight, UserPlus, Hash } from 'lucide-react-native';
import { supabase } from '../supabase/client';
import { Spacing, FontSize, FontWeight, BorderRadius, Shadow } from '../theme';

// Paleta escura local — independente do tema global
const D = {
  bg:          '#111210',
  surface:     '#161612',
  surfaceAlt:  '#1d1c17',
  border:      '#222018',
  accent:      '#c9a227',
  accentDark:  '#a8841a',
  accentText:  '#120f00',
  textPrimary: '#f0edd8',
  textSub:     '#4a4a3e',
  textMuted:   '#333328',
  textHint:    '#3a3a2e',
  danger:      '#e05c4a',
};

type Modo = 'login' | 'cadastro' | 'recuperar';

export default function AuthScreen() {
  const [modo, setModo] = useState<Modo>('login');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [nomeGrupo, setNomeGrupo] = useState('');
  const [codigoGrupo, setCodigoGrupo] = useState('');
  const [tipoEntrada, setTipoEntrada] = useState<'criar' | 'entrar'>('entrar');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);

  // ── Login ──────────────────────────────────────
  async function handleLogin() {
    if (!email.trim() || !senha)
      return Alert.alert('Atenção', 'Preencha email e senha.');
    setCarregando(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: senha,
      });
      if (error) throw error;
    } catch (e: any) {
      Alert.alert('Erro ao entrar', traduzirErro(e.message));
    } finally {
      setCarregando(false);
    }
  }

  // ── Cadastro ───────────────────────────────────
  async function handleCadastro() {
    if (!email.trim()) return Alert.alert('Atenção', 'Informe seu email.');
    if (senha.length < 6) return Alert.alert('Atenção', 'A senha deve ter ao menos 6 caracteres.');
    if (senha !== confirmarSenha) return Alert.alert('Atenção', 'As senhas não coincidem.');
    if (tipoEntrada === 'criar' && !nomeGrupo.trim())
      return Alert.alert('Atenção', 'Informe o nome do seu grupo familiar.');
    if (tipoEntrada === 'entrar' && !codigoGrupo.trim())
      return Alert.alert('Atenção', 'Informe o código do grupo para entrar.');

    setCarregando(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password: senha,
        options: { emailRedirectTo: 'exp://localhost:8081' },
      });
      if (error) throw error;
      if (!data.user) throw new Error('Usuário não criado.');
      const userId = data.user.id;

      if (tipoEntrada === 'criar') {
        const codigoConvite = Math.random().toString(36).substring(2, 8).toUpperCase();
        const { data: grupo, error: erroGrupo } = await supabase
          .from('grupos')
          .insert({ nome: nomeGrupo.trim(), codigo_convite: codigoConvite })
          .select()
          .single();
        if (erroGrupo) throw erroGrupo;
        const { error: erroMembro } = await supabase.rpc('inserir_membro', {
          p_user_id: userId, p_grupo_id: grupo.id,
        });
        if (erroMembro) throw erroMembro;
      } else {
        const codigoNormalizado = codigoGrupo.trim().toUpperCase();
        const { data: grupo, error: erroGrupo } = await supabase
          .from('grupos')
          .select('id, nome, codigo_convite')
          .or(`codigo_convite.eq.${codigoNormalizado},id.eq.${codigoGrupo.trim()}`)
          .maybeSingle();
        if (erroGrupo) throw erroGrupo;
        if (!grupo) throw new Error('Grupo não encontrado. Verifique o código informado.');
        const { error: erroMembro } = await supabase.rpc('inserir_membro', {
          p_user_id: userId, p_grupo_id: grupo.id,
        });
        if (erroMembro) throw erroMembro;
      }

      Alert.alert(
        '✅ Conta criada!',
        'Verifique seu email para confirmar o cadastro antes de entrar.',
        [{ text: 'OK', onPress: () => setModo('login') }]
      );
    } catch (e: any) {
      Alert.alert('Erro no cadastro', traduzirErro(e.message));
    } finally {
      setCarregando(false);
    }
  }

  // ── Recuperar senha ────────────────────────────
  async function handleRecuperar() {
    if (!email.trim()) return Alert.alert('Atenção', 'Informe seu email.');
    setCarregando(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo: 'rebowfinance://reset-password' }
      );
      if (error) throw error;
      Alert.alert(
        '📧 Email enviado',
        'Verifique sua caixa de entrada para redefinir a senha.',
        [{ text: 'OK', onPress: () => setModo('login') }]
      );
    } catch (e: any) {
      Alert.alert('Erro', traduzirErro(e.message));
    } finally {
      setCarregando(false);
    }
  }

  function traduzirErro(msg: string): string {
    if (msg.includes('Invalid login credentials')) return 'Email ou senha incorretos.';
    if (msg.includes('Email not confirmed')) return 'Confirme seu email antes de entrar.';
    if (msg.includes('User already registered')) return 'Este email já está cadastrado.';
    if (msg.includes('Password should be at least')) return 'A senha deve ter ao menos 6 caracteres.';
    if (msg.includes('Unable to validate email')) return 'Email inválido.';
    if (msg.includes('email rate limit')) return 'Limite de emails atingido. Tente em alguns minutos.';
    return msg;
  }

  const handleSubmit = modo === 'login' ? handleLogin
    : modo === 'cadastro' ? handleCadastro
    : handleRecuperar;

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>

          {/* ── Logo ── */}
          <View style={s.logoArea}>
            <Image
              source={require('../../assets/logo_rebow.png')}
              style={s.logoImg}
              resizeMode="contain"
            />
          </View>

          {/* ── Card do form ── */}
          <View style={s.card}>

            {/* Abas login/cadastro */}
            {modo !== 'recuperar' && (
              <View style={s.abas}>
                <TouchableOpacity
                  style={[s.aba, modo === 'login' && s.abaAtiva]}
                  onPress={() => setModo('login')}>
                  <Text style={[s.abaText, modo === 'login' && s.abaTextAtiva]}>Entrar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.aba, modo === 'cadastro' && s.abaAtiva]}
                  onPress={() => setModo('cadastro')}>
                  <Text style={[s.abaText, modo === 'cadastro' && s.abaTextAtiva]}>Criar conta</Text>
                </TouchableOpacity>
              </View>
            )}

            {modo === 'recuperar' && (
              <Text style={s.cardTitulo}>Recuperar senha</Text>
            )}

            {/* Email */}
            <Text style={s.label}>Email</Text>
            <View style={s.inputWrap}>
              <Mail size={16} color={D.textHint} />
              <TextInput
                style={s.input}
                value={email}
                onChangeText={setEmail}
                placeholder="seu@email.com"
                placeholderTextColor={D.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Senha */}
            {modo !== 'recuperar' && (
              <>
                <Text style={s.label}>Senha</Text>
                <View style={s.inputWrap}>
                  <Lock size={16} color={D.textHint} />
                  <TextInput
                    style={s.input}
                    value={senha}
                    onChangeText={setSenha}
                    placeholder="Mínimo 6 caracteres"
                    placeholderTextColor={D.textMuted}
                    secureTextEntry={!mostrarSenha}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity onPress={() => setMostrarSenha(v => !v)} style={s.eyeBtn}>
                    {mostrarSenha
                      ? <EyeOff size={16} color={D.textHint} />
                      : <Eye size={16} color={D.textHint} />}
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* Campos exclusivos do cadastro */}
            {modo === 'cadastro' && (
              <>
                <Text style={s.label}>Confirmar senha</Text>
                <View style={s.inputWrap}>
                  <Lock size={16} color={D.textHint} />
                  <TextInput
                    style={s.input}
                    value={confirmarSenha}
                    onChangeText={setConfirmarSenha}
                    placeholder="Repita a senha"
                    placeholderTextColor={D.textMuted}
                    secureTextEntry={!mostrarSenha}
                    autoCapitalize="none"
                  />
                </View>

                <Text style={s.label}>Grupo familiar</Text>
                <View style={s.tipoRow}>
                  <TouchableOpacity
                    style={[s.tipoBtn, tipoEntrada === 'entrar' && s.tipoBtnAtivo]}
                    onPress={() => setTipoEntrada('entrar')}>
                    <Text style={[s.tipoBtnText, tipoEntrada === 'entrar' && s.tipoBtnTextAtivo]}>
                      Entrar em grupo
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.tipoBtn, tipoEntrada === 'criar' && s.tipoBtnAtivo]}
                    onPress={() => setTipoEntrada('criar')}>
                    <Text style={[s.tipoBtnText, tipoEntrada === 'criar' && s.tipoBtnTextAtivo]}>
                      Criar novo grupo
                    </Text>
                  </TouchableOpacity>
                </View>

                {tipoEntrada === 'criar' ? (
                  <>
                    <Text style={s.labelSub}>Nome do grupo</Text>
                    <View style={s.inputWrap}>
                      <UserPlus size={16} color={D.textHint} />
                      <TextInput
                        style={s.input}
                        value={nomeGrupo}
                        onChangeText={setNomeGrupo}
                        placeholder="Ex: Família Silva, Kelvin e Thaylla..."
                        placeholderTextColor={D.textMuted}
                      />
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={s.labelSub}>Código do grupo</Text>
                    <View style={s.inputWrap}>
                      <Hash size={16} color={D.textHint} />
                      <TextInput
                        style={s.input}
                        value={codigoGrupo}
                        onChangeText={setCodigoGrupo}
                        placeholder="Ex: AC031B"
                        placeholderTextColor={D.textMuted}
                        autoCapitalize="characters"
                        autoCorrect={false}
                      />
                    </View>
                    <View style={s.dicaBox}>
                      <Text style={s.dicaText}>
                        💡 O código está em{' '}
                        <Text style={s.dicaNegrito}>Configurações → Código de Convite</Text>.
                      </Text>
                    </View>
                  </>
                )}
              </>
            )}

            {/* Botão principal */}
            <TouchableOpacity style={s.btn} onPress={handleSubmit} disabled={carregando}>
              {carregando
                ? <ActivityIndicator color={D.accentText} />
                : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={s.btnText}>
                      {modo === 'login' ? 'Entrar'
                        : modo === 'cadastro' ? 'Criar conta'
                        : 'Enviar email'}
                    </Text>
                    <ArrowRight size={18} color={D.accentText} strokeWidth={2.5} />
                  </View>
                )}
            </TouchableOpacity>

            {/* Links secundários */}
            {modo === 'login' && (
              <TouchableOpacity style={s.linkBtn} onPress={() => setModo('recuperar')}>
                <Text style={s.linkText}>Esqueci minha senha</Text>
              </TouchableOpacity>
            )}
            {modo === 'recuperar' && (
              <TouchableOpacity style={s.linkBtn} onPress={() => setModo('login')}>
                <Text style={s.linkText}>Voltar para o login</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: D.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: Spacing.lg },

  // Logo
  logoArea: { alignItems: 'center', marginBottom: Spacing.xl },
  logoImg:  { width: 140, height: 140 },

  // Card
  card: {
    backgroundColor: D.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: D.border,
  },
  cardTitulo: {
    fontSize: FontSize.xl, fontWeight: FontWeight.bold,
    color: D.textPrimary, marginBottom: Spacing.md,
  },

  // Abas
  abas: {
    flexDirection: 'row', backgroundColor: D.bg,
    borderRadius: BorderRadius.md, padding: 4,
    marginBottom: Spacing.lg,
    borderWidth: 1, borderColor: D.border,
  },
  aba:          { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: BorderRadius.sm },
  abaAtiva:     { backgroundColor: D.accent },
  abaText:      { fontSize: FontSize.sm, fontWeight: FontWeight.semiBold, color: D.textSub },
  abaTextAtiva: { color: D.accentText },

  // Labels
  label: {
    fontSize: FontSize.xs, fontWeight: FontWeight.semiBold,
    color: D.textHint, marginBottom: 7, marginTop: 4,
    letterSpacing: 0.5, textTransform: 'uppercase',
  },
  labelSub: {
    fontSize: FontSize.xs, fontWeight: FontWeight.semiBold,
    color: D.textHint, marginBottom: 6, marginTop: 2,
  },

  // Input
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: D.bg, borderWidth: 1, borderColor: D.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md, paddingVertical: 14,
    marginBottom: Spacing.md,
  },
  input: {
    flex: 1, fontSize: FontSize.md,
    color: D.textPrimary,
  },
  eyeBtn: { padding: 4 },

  // Tipo de grupo
  tipoRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tipoBtn: {
    flex: 1, paddingVertical: 10, alignItems: 'center',
    borderRadius: BorderRadius.md, borderWidth: 1, borderColor: D.border,
    backgroundColor: D.bg,
  },
  tipoBtnAtivo:     { backgroundColor: D.surfaceAlt, borderColor: D.accent },
  tipoBtnText:      { fontSize: FontSize.xs, fontWeight: FontWeight.semiBold, color: D.textSub, textAlign: 'center' },
  tipoBtnTextAtivo: { color: D.accent },

  // Dica
  dicaBox: {
    backgroundColor: D.surfaceAlt, borderRadius: BorderRadius.md,
    padding: 12, marginTop: -8, marginBottom: 12,
    borderWidth: 1, borderColor: D.border,
  },
  dicaText:    { fontSize: FontSize.xs, color: D.textHint, lineHeight: 18 },
  dicaNegrito: { fontWeight: FontWeight.bold, color: D.accent },

  // Botão principal
  btn: {
    backgroundColor: D.accent, borderRadius: BorderRadius.lg,
    paddingVertical: 17, alignItems: 'center', marginTop: Spacing.sm,
  },
  btnText: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: D.accentText },

  // Links
  linkBtn: { alignItems: 'center', paddingVertical: 14, marginTop: 4 },
  linkText: { fontSize: FontSize.sm, color: D.textSub, fontWeight: FontWeight.medium },
});
