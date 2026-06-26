// Cadastro / Login do cliente
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, spacing } from "@/src/theme";
import { useStore } from "@/src/store";
import { api, formatCPF, formatPhone, formatCEP } from "@/src/api";
import { PrimaryButton } from "@/src/components";

export default function RegisterScreen() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { setCustomer } = useStore();

  const [name, setName] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [zip, setZip] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("Marília");
  const [state, setState] = useState("SP");
  const [accept, setAccept] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async () => {
    setErr(null);
    const cleanCpf = cpf.replace(/\D/g, "");
    const cleanPhone = phone.replace(/\D/g, "");
    if (!name.trim()) return setErr("Informe seu nome.");
    if (cleanCpf.length !== 11) return setErr("CPF inválido.");
    if (!email.includes("@")) return setErr("Email inválido.");
    if (cleanPhone.length < 10) return setErr("Telefone inválido.");
    if (!accept) return setErr("Aceite o regulamento do Clube para continuar.");

    try {
      setBusy(true);
      const customer = await api.registerCustomer({
        name: name.trim(),
        cpf: cleanCpf,
        email: email.trim(),
        phone: cleanPhone,
        accepted_club_terms: accept,
        address: {
          zip_code: zip.replace(/\D/g, ""),
          street,
          number,
          district,
          city,
          state,
        },
      });
      await setCustomer(customer);
      if (next && typeof next === "string") {
        router.replace(next as any);
      } else {
        router.replace("/(tabs)/profile");
      }
    } catch (e: any) {
      setErr(e?.message || "Falha ao cadastrar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.header}>
          <Pressable testID="register-back" onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.white} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Junte-se ao Clube Moriah</Text>
            <Text style={styles.subtitle}>Cadastro rápido para liberar descontos</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          <Field label="Nome completo" value={name} onChangeText={setName} placeholder="Maria Silva" testID="register-name" autoCapitalize="words" />
          <Field
            label="CPF"
            value={formatCPF(cpf)}
            onChangeText={(t) => setCpf(t.replace(/\D/g, "").slice(0, 11))}
            placeholder="000.000.000-00"
            keyboardType="number-pad"
            testID="register-cpf"
          />
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="seu@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            testID="register-email"
          />
          <Field
            label="Telefone (WhatsApp)"
            value={formatPhone(phone)}
            onChangeText={(t) => setPhone(t.replace(/\D/g, "").slice(0, 11))}
            placeholder="(00) 00000-0000"
            keyboardType="phone-pad"
            testID="register-phone"
          />

          <Text style={styles.section}>Endereço (opcional)</Text>
          <View style={styles.rowGroup}>
            <View style={{ flex: 1 }}>
              <Field
                label="CEP"
                value={formatCEP(zip)}
                onChangeText={(t) => setZip(t.replace(/\D/g, "").slice(0, 8))}
                placeholder="00000-000"
                keyboardType="number-pad"
                testID="register-zip"
              />
            </View>
            <View style={{ width: 110 }}>
              <Field label="UF" value={state} onChangeText={setState} placeholder="SP" testID="register-state" autoCapitalize="characters" />
            </View>
          </View>
          <Field label="Rua" value={street} onChangeText={setStreet} placeholder="Rua Exemplo" testID="register-street" />
          <View style={styles.rowGroup}>
            <View style={{ width: 100 }}>
              <Field label="Número" value={number} onChangeText={setNumber} placeholder="100" testID="register-number" keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Bairro" value={district} onChangeText={setDistrict} placeholder="Centro" testID="register-district" />
            </View>
          </View>
          <Field label="Cidade" value={city} onChangeText={setCity} placeholder="Marília" testID="register-city" />

          <View style={styles.acceptCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.acceptTitle}>Aceito o regulamento do Clube Moriah</Text>
              <Pressable testID="register-club-terms" onPress={() => router.push("/club-terms")}>
                <Text style={styles.acceptLink}>Ler regulamento</Text>
              </Pressable>
            </View>
            <Switch
              testID="register-accept-toggle"
              value={accept}
              onValueChange={setAccept}
              trackColor={{ true: colors.primary, false: colors.divider }}
              thumbColor={colors.white}
            />
          </View>

          {err ? (
            <View style={styles.errBox}>
              <Ionicons name="warning-outline" size={18} color={colors.savings} />
              <Text style={styles.errText}>{err}</Text>
            </View>
          ) : null}

          <PrimaryButton
            testID="register-submit"
            title={busy ? "Cadastrando..." : "Criar conta e ativar Clube"}
            icon="checkmark-circle-outline"
            disabled={busy}
            onPress={onSubmit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, ...inputProps }: any) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...inputProps}
        placeholderTextColor={colors.textHint}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.primary,
    padding: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  backBtn: { padding: 4 },
  title: { color: colors.white, fontSize: fontSize.heading, fontWeight: "800" },
  subtitle: { color: colors.white, opacity: 0.85, fontSize: fontSize.small },
  label: { color: colors.textSecondary, fontWeight: "600", fontSize: fontSize.small },
  input: {
    backgroundColor: colors.white,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: fontSize.body,
    color: colors.textPrimary,
  },
  section: { marginTop: spacing.md, fontWeight: "800", color: colors.textPrimary, fontSize: fontSize.title },
  rowGroup: { flexDirection: "row", gap: 12 },
  acceptCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primaryLight,
    padding: spacing.md,
    borderRadius: radii.md,
    gap: 12,
  },
  acceptTitle: { color: colors.primaryDark, fontWeight: "700", fontSize: fontSize.body },
  acceptLink: { color: colors.primary, fontWeight: "700", marginTop: 2, fontSize: fontSize.small },
  errBox: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#FEF2F2",
    padding: spacing.md,
    borderRadius: radii.md,
    alignItems: "center",
  },
  errText: { color: colors.savings, flex: 1 },
});
