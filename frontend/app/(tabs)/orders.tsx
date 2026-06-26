// Lista de pedidos
import React from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, shadow, spacing } from "@/src/theme";
import { useStore } from "@/src/store";
import { formatBRL } from "@/src/api";
import { EmptyState, PrimaryButton } from "@/src/components";

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

export default function OrdersScreen() {
  const router = useRouter();
  const { orders } = useStore();

  if (orders.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <Text style={styles.title}>Meus Pedidos</Text>
        </View>
        <View style={{ flex: 1, justifyContent: "center" }}>
          <EmptyState
            icon="receipt-outline"
            title="Você ainda não tem pedidos"
            subtitle="Quando finalizar uma compra, ela aparecerá aqui."
          />
          <View style={{ padding: spacing.lg }}>
            <PrimaryButton testID="orders-empty-shop" title="Começar a comprar" onPress={() => router.push("/(tabs)/")} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Meus Pedidos</Text>
        <Text style={styles.subtitle}>{orders.length} {orders.length === 1 ? "pedido" : "pedidos"}</Text>
      </View>

      <FlatList
        data={orders}
        keyExtractor={(o) => o.external_order_id}
        contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: spacing.xxl }}
        renderItem={({ item }) => {
          const totalItems = item.items.reduce((s, i) => s + i.quantity, 0);
          return (
            <Pressable
              testID={`order-card-${item.external_order_id}`}
              onPress={() => router.push(`/order/${item.external_order_id}`)}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.cardHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.orderId}>{item.external_order_id}</Text>
                  <Text style={styles.orderDate}>{formatDate(item.created_at)}</Text>
                </View>
                <View style={styles.statusPill}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.primaryDark} />
                  <Text style={styles.statusText}>Confirmado</Text>
                </View>
              </View>
              <View style={styles.cardBody}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemsLine}>
                    {totalItems} {totalItems === 1 ? "item" : "itens"} · {item.delivery_type === "pickup" ? "Retirada" : "Entrega"}
                  </Text>
                  {item.club_discount > 0 && (
                    <Text style={styles.savingsLine}>
                      Economia Clube: {formatBRL(item.club_discount)}
                    </Text>
                  )}
                </View>
                <Text style={styles.total}>{formatBRL(item.total)}</Text>
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.primary,
    padding: spacing.lg,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  title: { color: colors.white, fontSize: fontSize.h1, fontWeight: "800" },
  subtitle: { color: colors.white, opacity: 0.85, fontSize: fontSize.body },
  card: { backgroundColor: colors.card, borderRadius: radii.md, padding: spacing.md, gap: spacing.sm, ...shadow.card },
  cardHead: { flexDirection: "row", alignItems: "center" },
  orderId: { fontWeight: "800", color: colors.textPrimary, fontSize: fontSize.body },
  orderDate: { fontSize: fontSize.small, color: colors.textSecondary },
  statusPill: {
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  statusText: { color: colors.primaryDark, fontWeight: "700", fontSize: 11 },
  cardBody: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  itemsLine: { color: colors.textSecondary, fontSize: fontSize.small },
  savingsLine: { color: colors.primaryDark, fontSize: fontSize.small, fontWeight: "600", marginTop: 2 },
  total: { fontSize: fontSize.heading, fontWeight: "800", color: colors.primary },
});
