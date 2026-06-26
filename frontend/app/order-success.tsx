// Sucesso pós-pedido
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, shadow, spacing } from "@/src/theme";
import { useStore } from "@/src/store";
import { formatBRL } from "@/src/api";
import { PrimaryButton } from "@/src/components";

export default function OrderSuccessScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { orders } = useStore();
  const order = orders.find((o) => o.external_order_id === id);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, alignItems: "stretch" }}>
        <View style={styles.center}>
          <View style={styles.checkCircle}>
            <Ionicons name="checkmark" size={64} color={colors.white} />
          </View>
          <Text style={styles.title}>Pedido confirmado!</Text>
          <Text style={styles.subtitle}>
            Recebemos seu pedido. Em instantes você receberá uma confirmação por WhatsApp.
          </Text>
        </View>

        {order && (
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Número do pedido</Text>
                <Text testID="success-order-id" style={styles.orderId}>{order.external_order_id}</Text>
              </View>
              <View style={styles.pill}>
                <Ionicons name="checkmark-circle" size={14} color={colors.primaryDark} />
                <Text style={styles.pillText}>Confirmado</Text>
              </View>
            </View>

            <View style={styles.sep} />

            <Row label="Forma de entrega" value={order.delivery_type === "pickup" ? "Retirar na loja" : "Entrega"} />
            <Row label="Pagamento" value={order.payment_method.toUpperCase()} />
            <Row label="Itens" value={`${order.items.reduce((s, i) => s + i.quantity, 0)} produtos`} />

            <View style={styles.sep} />

            <SumRow label="Subtotal" value={formatBRL(order.subtotal)} />
            {order.club_discount > 0 && (
              <SumRow label="Desconto Clube" value={`-${formatBRL(order.club_discount)}`} color={colors.primaryDark} />
            )}
            <SumRow label="Total pago" value={formatBRL(order.total)} bold large />

            {order.club_discount > 0 && (
              <View style={styles.savingsBanner} testID="success-savings-banner">
                <Ionicons name="ribbon" size={18} color={colors.primaryDark} />
                <Text style={styles.savingsText}>
                  Você economizou <Text style={{ fontWeight: "800" }}>{formatBRL(order.club_discount)}</Text> com o Clube Moriah 🎉
                </Text>
              </View>
            )}
          </View>
        )}

        <View style={{ gap: 12 }}>
          <PrimaryButton
            testID="success-back-home"
            title="Voltar ao início"
            icon="home-outline"
            onPress={() => router.replace("/(tabs)/")}
          />
          <Pressable testID="success-see-orders" onPress={() => router.replace("/(tabs)/orders")}>
            <Text style={styles.link}>Ver meus pedidos →</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
      <Text style={{ color: colors.textSecondary, fontSize: fontSize.small }}>{label}</Text>
      <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: fontSize.body }}>{value}</Text>
    </View>
  );
}

function SumRow({ label, value, color, bold, large }: any) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
      <Text style={{ color: color || colors.textSecondary, fontWeight: bold ? "800" : "400", fontSize: large ? fontSize.title : fontSize.body }}>{label}</Text>
      <Text style={{ color: color || (bold ? colors.primary : colors.textPrimary), fontWeight: bold ? "800" : "600", fontSize: large ? fontSize.heading : fontSize.body }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: "center", paddingTop: spacing.xl, gap: spacing.md },
  checkCircle: {
    width: 120, height: 120, borderRadius: 60,
    backgroundColor: colors.primary,
    alignItems: "center", justifyContent: "center",
    ...shadow.floating,
  },
  title: { fontSize: fontSize.h2, fontWeight: "800", color: colors.textPrimary, textAlign: "center" },
  subtitle: { fontSize: fontSize.body, color: colors.textSecondary, textAlign: "center", lineHeight: 22 },
  card: { backgroundColor: colors.card, borderRadius: radii.md, padding: spacing.lg, ...shadow.card },
  cardHead: { flexDirection: "row", alignItems: "center" },
  label: { fontSize: 11, color: colors.textSecondary },
  orderId: { fontSize: fontSize.title, fontWeight: "800", color: colors.textPrimary },
  pill: {
    flexDirection: "row", gap: 4, alignItems: "center",
    backgroundColor: colors.primaryLight, paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: radii.pill,
  },
  pillText: { color: colors.primaryDark, fontWeight: "700", fontSize: 11 },
  sep: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.md },
  savingsBanner: {
    flexDirection: "row", gap: 8, alignItems: "center",
    backgroundColor: colors.primaryLight,
    padding: spacing.md, borderRadius: radii.md, marginTop: spacing.md,
  },
  savingsText: { flex: 1, color: colors.primaryDark, fontSize: fontSize.small },
  link: { color: colors.primary, fontWeight: "700", textAlign: "center", padding: spacing.sm },
});
