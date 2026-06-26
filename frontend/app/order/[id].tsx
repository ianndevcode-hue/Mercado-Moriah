// Detalhe do pedido
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, shadow, spacing } from "@/src/theme";
import { useStore } from "@/src/store";
import { formatBRL } from "@/src/api";

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("pt-BR", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

const PAY_LABEL: Record<string, string> = {
  pix: "PIX",
  credit: "Cartão de Crédito",
  debit: "Cartão de Débito",
  cash: "Dinheiro",
};

export default function OrderDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { orders } = useStore();
  const order = orders.find((o) => o.external_order_id === id);

  if (!order) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <Text style={{ padding: spacing.lg }}>Pedido não encontrado</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable testID="order-back" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.white} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Pedido</Text>
          <Text style={styles.subtitle}>{order.external_order_id}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.k}>Data</Text>
            <Text style={styles.v}>{formatDate(order.created_at)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.k}>Entrega</Text>
            <Text style={styles.v}>{order.delivery_type === "pickup" ? "Retirar na loja" : "Entrega"}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.k}>Pagamento</Text>
            <Text style={styles.v}>{PAY_LABEL[order.payment_method] || order.payment_method}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.k}>Status</Text>
            <View style={styles.statusPill}>
              <Ionicons name="checkmark-circle" size={12} color={colors.primaryDark} />
              <Text style={styles.statusText}>Confirmado</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Itens ({order.items.length})</Text>
          {order.items.map((item, idx) => (
            <View key={`${item.pdv_product_id}-${idx}`} style={styles.itemRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName} numberOfLines={2}>
                  {item.quantity}x {item.name || `Produto ${item.pdv_product_id}`}
                </Text>
                {item.discount_reason && (
                  <Text style={styles.itemDiscount}>Desconto Clube aplicado</Text>
                )}
              </View>
              <View style={{ alignItems: "flex-end" }}>
                {item.club_unit_price < item.regular_unit_price && (
                  <Text style={styles.itemRegular}>
                    {formatBRL(item.regular_unit_price * item.quantity)}
                  </Text>
                )}
                <Text style={styles.itemTotal}>
                  {formatBRL(item.club_unit_price * item.quantity)}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <SumRow label="Subtotal" value={formatBRL(order.subtotal)} />
          {order.club_discount > 0 && (
            <SumRow label="Desconto Clube" value={`-${formatBRL(order.club_discount)}`} color={colors.primaryDark} />
          )}
          <SumRow label="Total" value={formatBRL(order.total)} bold large />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SumRow({ label, value, color, bold, large }: any) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
      <Text style={{ color: color || colors.textSecondary, fontWeight: bold ? "800" : "400", fontSize: large ? fontSize.title : fontSize.body }}>{label}</Text>
      <Text style={{ color: color || (bold ? colors.primary : colors.textPrimary), fontWeight: bold ? "800" : "700", fontSize: large ? fontSize.heading : fontSize.body }}>{value}</Text>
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
  card: { backgroundColor: colors.card, borderRadius: radii.md, padding: spacing.md, gap: 8, ...shadow.card },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
  k: { color: colors.textSecondary },
  v: { color: colors.textPrimary, fontWeight: "700" },
  sectionTitle: { fontSize: fontSize.title, fontWeight: "800", color: colors.textPrimary, marginBottom: 4 },
  itemRow: { flexDirection: "row", paddingVertical: 8, borderTopWidth: 1, borderColor: colors.divider },
  itemName: { fontSize: fontSize.body, color: colors.textPrimary, fontWeight: "600" },
  itemDiscount: { fontSize: 11, color: colors.primaryDark, fontWeight: "700", marginTop: 2 },
  itemRegular: { fontSize: 11, color: colors.textHint, textDecorationLine: "line-through" },
  itemTotal: { fontWeight: "800", color: colors.textPrimary, fontSize: fontSize.body },
  statusPill: {
    flexDirection: "row", gap: 4, alignItems: "center",
    backgroundColor: colors.primaryLight, paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: radii.pill,
  },
  statusText: { color: colors.primaryDark, fontWeight: "700", fontSize: 11 },
});
