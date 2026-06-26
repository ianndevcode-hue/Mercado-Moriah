// Tela de Login do cliente — usa CPF
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, spacing, shadow } from "@/src/theme";
import { useStore } from "@/src/store";
import { api, formatCPF } from "@/src/api";
import { MoriahLogo, PrimaryButton } from "@/src/components";

export default function CustomerLoginScreen() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { setCustomer } = useStore();
  const [cpf, setCpf] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async () => {
    setErr(null);
    const clean = cpf.replace(/\D/g, "");
    if (clean.length !== 11) {
      setErr("Informe um CPF válido (11 dígitos).");
      return;
    }
    setBusy(true);
    try {
      const customer = await api.loginCustomer(clean);
      await setCustomer(customer);
      if (next && typeof next === "string") {
        router.replace(next as any);
      } else {
        router.replace("/(tabs)/profile");
      }
    } catch (e: any) {
      setErr(e?.message || "Falha ao entrar. Crie sua conta para começar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.header}>
          <Pressable testID="login-back" onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.white} />
          </Pressable>
          <MoriahLogo size={80} variant="white" />
          <Text style={styles.headerTitle}>Bem-vindo de volta</Text>
          <Text style={styles.headerSub}>Entre com seu CPF para acessar sua conta</Text>
        </View>

        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.label}>CPF</Text>
            <TextInput
              testID="login-cpf"
              value={formatCPF(cpf)}
              onChangeText={(t) => {
                setCpf(t.replace(/\D/g, "").slice(0, 11));
                if (err) setErr(null);
              }}
              placeholder="000.000.000-00"
              placeholderTextColor={colors.textHint}
              keyboardType="number-pad"
              maxLength={14}
              style={styles.input}
            />
            <Text style={styles.helper}>Use o CPF que você cadastrou no Clube Moriah.</Text>

            {err ? (
              <View style={styles.errBox}>
                <Ionicons name="warning-outline" size={16} color={colors.savings} />
                <Text style={{ color: colors.savings, flex: 1, fontSize: fontSize.small }}>{err}</Text>
              </View>
            ) : null}

            <PrimaryButton
              testID="login-submit"
              title={busy ? "Entrando..." : "Entrar"}
              icon="log-in-outline"
              onPress={busy ? () => {} : onSubmit}
            />
          </View>

          <View style={styles.divider}>
            <View style={styles.divLine} />
            <Text style={styles.divText}>ou</Text>
            <View style={styles.divLine} />
          </View>

          <Pressable
            testID="login-register-link"
            onPress={() => router.replace(`/register${next ? `?next=${encodeURIComponent(String(next))}` : ""}`)}
            style={styles.registerBtn}
          >
            <Ionicons name="person-add-outline" size={18} color={colors.primaryDark} />
            <Text style={styles.registerText}>Criar minha conta · Entrar no Clube</Text>
          </Pressable>

          <View style={styles.infoBox}>
            <Ionicons name="information-circle-outline" size={18} color={colors.primaryDark} />
            <Text style={styles.infoText}>
              Membros do Clube Moriah têm descontos exclusivos em milhares de produtos. O cadastro é gratuito.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    alignItems: "center",
    gap: 8,
  },
  backBtn: { position: "absolute", top: spacing.md, left: spacing.md, padding: 8, zIndex: 1 },
  headerTitle: { color: colors.white, fontSize: fontSize.h1, fontWeight: "900", marginTop: spacing.sm },
  headerSub: { color: colors.white, opacity: 0.92, fontSize: fontSize.body, textAlign: "center" },

  card: { backgroundColor: colors.white, padding: spacing.lg, borderRadius: radii.lg, gap: 10, ...shadow.card, marginTop: -spacing.lg },
  label: { color: colors.textSecondary, fontWeight: "700", fontSize: fontSize.small },
  input: { backgroundColor: colors.bg, borderRadius: radii.md, borderWidth: 1, borderColor: colors.divider, paddingHorizontal: 14, paddingVertical: 14, fontSize: fontSize.heading, fontWeight: "700", color: colors.textPrimary, letterSpacing: 0.5 },
  helper: { color: colors.textHint, fontSize: 12 },
  errBox: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: "#FEF2F2", padding: spacing.sm, borderRadius: radii.md },

  divider: { flexDirection: "row", alignItems: "center", gap: 12 },
  divLine: { flex: 1, height: 1, backgroundColor: colors.divider },
  divText: { color: colors.textHint, fontSize: fontSize.small, fontWeight: "700" },

  registerBtn: { flexDirection: "row", gap: 8, justifyContent: "center", alignItems: "center", paddingVertical: 14, borderRadius: radii.pill, borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.white },
  registerText: { color: colors.primaryDark, fontWeight: "800", fontSize: fontSize.body },

  infoBox: { flexDirection: "row", gap: 10, alignItems: "flex-start", backgroundColor: colors.primaryLight, padding: spacing.md, borderRadius: radii.md },
  infoText: { flex: 1, color: colors.primaryDark, fontSize: fontSize.small, lineHeight: 20 },
});
