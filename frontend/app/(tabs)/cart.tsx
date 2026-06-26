// Carrinho
import React from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, shadow, spacing } from "@/src/theme";
import { useStore } from "@/src/store";
import { formatBRL } from "@/src/api";
import { EmptyState, PrimaryButton } from "@/src/components";

const PLACEHOLDER = "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?w=400";

export default function CartScreen() {
  const router = useRouter();
  const {
    cart,
    cartCount,
    cartSubtotal,
    cartClubDiscount,
    cartTotal,
    isClubMember,
    customer,
    setQuantity,
    removeFromCart,
    clearCart,
  } = useStore();

  if (cart.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <Text style={styles.title}>Carrinho</Text>
        </View>
        <View style={{ flex: 1, justifyContent: "center" }}>
          <EmptyState
            icon="cart-outline"
            title="Seu carrinho está vazio"
            subtitle="Explore o catálogo e adicione produtos com preços do Clube Moriah."
          />
          <View style={{ padding: spacing.lg }}>
            <PrimaryButton
              testID="cart-empty-go-shop"
              title="Começar a comprar"
              icon="basket-outline"
              onPress={() => router.push("/(tabs)/")}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Carrinho</Text>
        <Text style={styles.subtitle}>
          {cartCount} {cartCount === 1 ? "item" : "itens"}
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 220 }}>
        {cart.map((line) => {
          const hasClub = line.product.club_price != null && line.product.club_price < line.product.regular_price;
          const unit = isClubMember && hasClub ? line.product.club_price! : line.product.regular_price;
          return (
            <View key={line.product.id} testID={`cart-line-${line.product.id}`} style={styles.line}>
              <Image source={{ uri: line.product.image_url || PLACEHOLDER }} style={styles.thumb} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.lineName} numberOfLines={2}>{line.product.name}</Text>
                {hasClub && isClubMember ? (
                  <Text style={styles.lineRegular}>{formatBRL(line.product.regular_price)}</Text>
                ) : null}
                <Text style={styles.lineUnit}>{formatBRL(unit)} / {line.product.unit}</Text>
                <View style={styles.stepper}>
                  <Pressable
                    testID={`cart-${line.product.id}-decrement`}
                    onPress={() => setQuantity(line.product.id, line.quantity - 1)}
                    style={styles.stepBtn}
                  >
                    <Ionicons name="remove" size={16} color={colors.primary} />
                  </Pressable>
                  <Text style={styles.qty}>{line.quantity}</Text>
                  <Pressable
                    testID={`cart-${line.product.id}-increment`}
                    onPress={() => setQuantity(line.product.id, line.quantity + 1)}
                    style={styles.stepBtn}
                  >
                    <Ionicons name="add" size={16} color={colors.primary} />
                  </Pressable>
                </View>
              </View>
              <View style={{ alignItems: "flex-end", gap: 6 }}>
                <Text style={styles.lineTotal}>{formatBRL(unit * line.quantity)}</Text>
                <Pressable
                  testID={`cart-${line.product.id}-remove`}
                  onPress={() => removeFromCart(line.product.id)}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.savings} />
                </Pressable>
              </View>
            </View>
          );
        })}

        <Pressable testID="cart-clear" onPress={clearCart} style={styles.clearBtn}>
          <Ionicons name="trash-outline" size={16} color={colors.savings} />
          <Text style={{ color: colors.savings, fontWeight: "600" }}>Limpar carrinho</Text>
        </Pressable>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Subtotal</Text>
          <Text style={styles.rowValue}>{formatBRL(cartSubtotal)}</Text>
        </View>
        {cartClubDiscount > 0 && (
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.primaryDark }]}>Desconto Clube</Text>
            <Text style={[styles.rowValue, { color: colors.primaryDark }]}>-{formatBRL(cartClubDiscount)}</Text>
          </View>
        )}
        <View style={[styles.row, { marginTop: 4 }]}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue} testID="cart-total">{formatBRL(cartTotal)}</Text>
        </View>
        {!isClubMember && (
          <Pressable
            testID="cart-promo-banner"
            onPress={() => router.push(customer ? "/club-terms" : "/register")}
            style={styles.clubBanner}
          >
            <Ionicons name="ribbon-outline" size={18} color={colors.primaryDark} />
            <Text style={{ flex: 1, color: colors.primaryDark, fontSize: fontSize.small }}>
              Vire membro do Clube e economize ainda mais.
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.primaryDark} />
          </Pressable>
        )}
        <PrimaryButton
          testID="cart-checkout-btn"
          title="Finalizar pedido"
          icon="arrow-forward"
          onPress={() => router.push(customer ? "/checkout" : "/register?next=/checkout")}
        />
      </View>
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
  line: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  thumb: { width: 72, height: 72, borderRadius: radii.sm, backgroundColor: "#eef2f3" },
  lineName: { fontSize: fontSize.body, fontWeight: "700", color: colors.textPrimary },
  lineUnit: { fontSize: fontSize.small, color: colors.textSecondary },
  lineRegular: { fontSize: 11, color: colors.textHint, textDecorationLine: "line-through" },
  lineTotal: { fontSize: fontSize.body, fontWeight: "800", color: colors.textPrimary },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
    backgroundColor: colors.primaryLight,
    borderRadius: radii.pill,
    paddingHorizontal: 4,
    alignSelf: "flex-start",
  },
  stepBtn: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  qty: { fontWeight: "800", color: colors.primaryDark, paddingHorizontal: 6 },
  clearBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: spacing.sm,
    marginTop: spacing.sm,
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    padding: spacing.lg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    gap: spacing.sm,
    ...shadow.floating,
  },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rowLabel: { fontSize: fontSize.body, color: colors.textSecondary },
  rowValue: { fontSize: fontSize.body, fontWeight: "600", color: colors.textPrimary },
  totalLabel: { fontSize: fontSize.title, fontWeight: "800", color: colors.textPrimary },
  totalValue: { fontSize: fontSize.heading, fontWeight: "800", color: colors.primary },
  clubBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.primaryLight,
    padding: spacing.md,
    borderRadius: radii.md,
  },
});
