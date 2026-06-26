// Perfil
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, shadow, spacing } from "@/src/theme";
import { useStore } from "@/src/store";
import { formatCPF, formatPhone } from "@/src/api";
import { MoriahLogo, PrimaryButton } from "@/src/components";

export default function ProfileScreen() {
  const router = useRouter();
  const { customer, setCustomer, isClubMember, orders, clearCart } = useStore();

  if (!customer) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <Text style={styles.title}>Perfil</Text>
        </View>
        <View style={{ flex: 1, padding: spacing.lg, gap: spacing.lg, alignItems: "center", justifyContent: "center" }}>
          <MoriahLogo size={72} />
          <Text style={styles.welcome}>Bem-vindo!</Text>
          <Text style={styles.welcomeSub}>
            Faça parte do Clube e tenha descontos exclusivos em milhares de produtos.
          </Text>
          <View style={{ width: "100%", gap: 12 }}>
            <PrimaryButton
              testID="profile-login-btn"
              title="Entrar com meu CPF"
              icon="log-in-outline"
              onPress={() => router.push("/login")}
            />
            <Pressable
              testID="profile-register-btn"
              onPress={() => router.push("/register")}
              style={{ paddingVertical: 14, borderRadius: 999, borderWidth: 1.5, borderColor: colors.primary, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
            >
              <Ionicons name="person-add-outline" size={18} color={colors.primaryDark} />
              <Text style={{ color: colors.primaryDark, fontWeight: "800", fontSize: fontSize.body }}>Criar minha conta</Text>
            </Pressable>
            <Pressable testID="profile-club-terms-link" onPress={() => router.push("/club-terms")}>
              <Text style={styles.linkText}>Conheça o regulamento do Clube Moriah →</Text>
            </Pressable>
            <Pressable testID="profile-conferencia-anon-link" onPress={() => router.push("/conferencia")}>
              <Text style={[styles.linkText, { color: colors.textSecondary, fontSize: fontSize.small }]}>
                Sou funcionário · Acessar Conferência →
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {customer.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{customer.name}</Text>
            <Text style={styles.userMeta}>{formatCPF(customer.cpf)}</Text>
          </View>
        </View>

        <View style={[styles.clubChip, isClubMember ? styles.clubActive : styles.clubInactive]}>
          <Ionicons
            name={isClubMember ? "checkmark-circle" : "time-outline"}
            size={16}
            color={colors.white}
          />
          <Text style={styles.clubChipText}>
            {isClubMember ? "Clube Moriah ATIVO" : "Aguardando ativação"}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}>
        {/* Dados */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dados pessoais</Text>
          <Row icon="mail-outline" label="Email" value={customer.email} />
          <Row icon="call-outline" label="Telefone" value={formatPhone(customer.phone)} />
          {customer.address?.city && (
            <Row icon="location-outline" label="Endereço" value={`${customer.address.street}, ${customer.address.number} - ${customer.address.district}, ${customer.address.city}/${customer.address.state}`} />
          )}
        </View>

        {/* Atalhos */}
        <View style={styles.card}>
          <Pressable
            testID="profile-orders-link"
            onPress={() => router.push("/(tabs)/orders")}
            style={styles.actionRow}
          >
            <Ionicons name="receipt-outline" size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.actionLabel}>Meus Pedidos</Text>
              <Text style={styles.actionMeta}>{orders.length} {orders.length === 1 ? "pedido" : "pedidos"}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textHint} />
          </Pressable>
          <View style={styles.sep} />
          <Pressable
            testID="profile-club-link"
            onPress={() => router.push("/club-terms")}
            style={styles.actionRow}
          >
            <Ionicons name="ribbon-outline" size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.actionLabel}>Clube Moriah</Text>
              <Text style={styles.actionMeta}>Regulamento e benefícios</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textHint} />
          </Pressable>
          <View style={styles.sep} />
          <Pressable
            testID="profile-conferencia-link"
            onPress={() => router.push("/conferencia")}
            style={styles.actionRow}
          >
            <Ionicons name="shield-checkmark-outline" size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.actionLabel}>Conferência de Recebimento</Text>
              <Text style={styles.actionMeta}>Apenas funcionários — confira NF-e recebidas</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textHint} />
          </Pressable>
        </View>

        <Pressable
          testID="profile-logout-btn"
          onPress={async () => {
            await setCustomer(null);
            await clearCart();
          }}
          style={styles.logoutBtn}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.savings} />
          <Text style={styles.logoutText}>Sair da conta</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={colors.textSecondary} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.primary,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    gap: 12,
  },
  title: { color: colors.white, fontSize: fontSize.h1, fontWeight: "800" },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.primaryDark, fontWeight: "800", fontSize: fontSize.heading },
  userName: { color: colors.white, fontSize: fontSize.title, fontWeight: "800" },
  userMeta: { color: colors.white, opacity: 0.85, fontSize: fontSize.small },
  clubChip: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    alignSelf: "flex-start",
  },
  clubActive: { backgroundColor: colors.primaryDark },
  clubInactive: { backgroundColor: colors.accent },
  clubChipText: { color: colors.white, fontWeight: "700", fontSize: 12 },
  welcome: { fontSize: fontSize.heading, fontWeight: "800", color: colors.textPrimary, textAlign: "center" },
  welcomeSub: { color: colors.textSecondary, textAlign: "center", fontSize: fontSize.body, lineHeight: 22 },
  linkText: { textAlign: "center", color: colors.primary, fontWeight: "700" },
  card: { backgroundColor: colors.card, borderRadius: radii.md, padding: spacing.md, gap: 12, ...shadow.card },
  cardTitle: { fontSize: fontSize.body, fontWeight: "800", color: colors.textPrimary },
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  rowLabel: { fontSize: 11, color: colors.textSecondary },
  rowValue: { fontSize: fontSize.body, color: colors.textPrimary, fontWeight: "600" },
  actionRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  actionLabel: { fontSize: fontSize.body, color: colors.textPrimary, fontWeight: "700" },
  actionMeta: { fontSize: fontSize.small, color: colors.textSecondary },
  sep: { height: 1, backgroundColor: colors.divider },
  logoutBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    paddingVertical: spacing.md,
    backgroundColor: colors.white,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  logoutText: { color: colors.savings, fontWeight: "700" },
});
