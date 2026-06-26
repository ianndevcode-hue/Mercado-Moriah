// Detalhe do produto
import React, { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, shadow, spacing } from "@/src/theme";
import { useCatalog, useStore } from "@/src/store";
import { formatBRL } from "@/src/api";
import { PrimaryButton } from "@/src/components";

const PLACEHOLDER = "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?w=600";

export default function ProductDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { products } = useCatalog();
  const { addToCart, isClubMember, getQty } = useStore();
  const product = products.find((p) => p.id === id);
  const [qty, setQty] = useState(1);

  if (!product) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <Text style={{ padding: spacing.lg }}>Produto não encontrado</Text>
      </SafeAreaView>
    );
  }

  const hasClub = product.club_price != null && product.club_price < product.regular_price;
  const effective = isClubMember && hasClub ? product.club_price! : product.regular_price;
  const savings = hasClub ? product.regular_price - product.club_price! : 0;
  const inCart = getQty(product.id);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.imageWrap}>
          <Image source={{ uri: product.image_url || PLACEHOLDER }} style={styles.image} />
          <Pressable testID="product-back" onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.white} />
          </Pressable>
          {hasClub && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                -{Math.round((savings / product.regular_price) * 100)}% Clube
              </Text>
            </View>
          )}
        </View>

        <View style={styles.content}>
          {product.brand ? <Text style={styles.brand}>{product.brand}</Text> : null}
          <Text style={styles.name}>{product.name}</Text>

          <View style={styles.priceRow}>
            {hasClub && (
              <Text style={styles.regular}>{formatBRL(product.regular_price)}</Text>
            )}
            <Text style={styles.price} testID="detail-price">{formatBRL(effective)} <Text style={styles.unit}>/{product.unit}</Text></Text>
          </View>

          {hasClub && (
            <View style={styles.savingsCard} testID="detail-club-banner">
              <Ionicons name="ribbon" size={20} color={colors.primaryDark} />
              <View style={{ flex: 1 }}>
                <Text style={styles.savingsTitle}>
                  {isClubMember
                    ? `Você economiza ${formatBRL(savings)}/un como membro do Clube`
                    : `Sócios do Clube pagam ${formatBRL(product.club_price!)}/un`}
                </Text>
                {!isClubMember && (
                  <Pressable testID="detail-go-club" onPress={() => router.push("/club-terms")}>
                    <Text style={styles.savingsLink}>Saiba como entrar →</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}

          <View style={styles.stockRow}>
            <Ionicons
              name={product.stock_quantity > 0 ? "checkmark-circle" : "close-circle"}
              size={16}
              color={product.stock_quantity > 0 ? colors.success : colors.savings}
            />
            <Text style={styles.stockText}>
              {product.stock_quantity > 0
                ? `${product.stock_quantity} em estoque`
                : "Sem estoque"}
            </Text>
            {product.ean ? <Text style={styles.ean}>EAN: {product.ean}</Text> : null}
          </View>

          <Text style={styles.descTitle}>Descrição</Text>
          <Text style={styles.desc}>{product.description || "—"}</Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.stepper}>
          <Pressable
            testID="detail-qty-decrement"
            onPress={() => setQty(Math.max(1, qty - 1))}
            style={styles.stepBtn}
          >
            <Ionicons name="remove" size={18} color={colors.primary} />
          </Pressable>
          <Text style={styles.qtyText}>{qty}</Text>
          <Pressable
            testID="detail-qty-increment"
            onPress={() => setQty(qty + 1)}
            style={styles.stepBtn}
          >
            <Ionicons name="add" size={18} color={colors.primary} />
          </Pressable>
        </View>
        <View style={{ flex: 1 }}>
          <PrimaryButton
            testID="detail-add-to-cart"
            title={inCart > 0 ? `Adicionar +${qty} (no carrinho: ${inCart})` : `Adicionar ${formatBRL(effective * qty)}`}
            icon="cart-outline"
            disabled={product.stock_quantity <= 0}
            onPress={async () => {
              await addToCart(product, qty);
              router.back();
            }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  imageWrap: { position: "relative", backgroundColor: "#eef2f3" },
  image: { width: "100%", height: 320, resizeMode: "cover" },
  backBtn: {
    position: "absolute",
    top: spacing.md,
    left: spacing.md,
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center", justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    backgroundColor: colors.savings,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  badgeText: { color: colors.white, fontWeight: "800", fontSize: 12 },
  content: { padding: spacing.lg, gap: 8 },
  brand: { color: colors.textSecondary, fontWeight: "700", textTransform: "uppercase", fontSize: 11 },
  name: { fontSize: fontSize.h1, fontWeight: "800", color: colors.textPrimary },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 10, marginTop: 4 },
  regular: { color: colors.textHint, textDecorationLine: "line-through", fontSize: fontSize.body },
  price: { fontSize: fontSize.h1, fontWeight: "800", color: colors.primary },
  unit: { fontSize: fontSize.body, color: colors.textSecondary, fontWeight: "500" },
  savingsCard: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: colors.primaryLight,
    padding: spacing.md,
    borderRadius: radii.md,
    marginTop: spacing.sm,
  },
  savingsTitle: { color: colors.primaryDark, fontWeight: "700", fontSize: fontSize.small },
  savingsLink: { color: colors.primary, fontWeight: "700", fontSize: fontSize.small, marginTop: 2 },
  stockRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.sm },
  stockText: { color: colors.textSecondary, fontSize: fontSize.small },
  ean: { color: colors.textHint, fontSize: 11, marginLeft: 8 },
  descTitle: { fontWeight: "800", color: colors.textPrimary, marginTop: spacing.md, fontSize: fontSize.body },
  desc: { color: colors.textSecondary, lineHeight: 22 },
  footer: {
    position: "absolute",
    left: 0, right: 0, bottom: 0,
    backgroundColor: colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: spacing.lg,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    ...shadow.floating,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primaryLight,
    borderRadius: radii.pill,
  },
  stepBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  qtyText: { fontWeight: "800", color: colors.primaryDark, paddingHorizontal: 8, fontSize: fontSize.body },
});
