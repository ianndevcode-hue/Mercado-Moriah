// Home / Início
import React, { useMemo } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, shadow, spacing } from "@/src/theme";
import { MoriahLogo, ProductCard } from "@/src/components";
import { useCatalog, useStore } from "@/src/store";
import { formatBRL } from "@/src/api";

const CATEGORY_ICONS: Record<string, any> = {
  hortifruti: "leaf-outline",
  acougue: "restaurant-outline",
  padaria: "cafe-outline",
  bebidas: "wine-outline",
  mercearia: "basket-outline",
  limpeza: "sparkles-outline",
  higiene: "water-outline",
  congelados: "snow-outline",
};

function iconForCategory(cat: { id: string; name: string }): any {
  if (CATEGORY_ICONS[cat.id]) return CATEGORY_ICONS[cat.id];
  const n = (cat.name || "").toLowerCase();
  if (n.includes("agua") || n.includes("água")) return "water-outline";
  if (n.includes("refrig") || n.includes("suco")) return "wine-outline";
  if (n.includes("cerveja") || n.includes("bebida")) return "beer-outline";
  if (n.includes("biscoit") || n.includes("bidcoit") || n.includes("salgad") || n.includes("doces"))
    return "fast-food-outline";
  if (n.includes("chocolate") || n.includes("bombom")) return "ice-cream-outline";
  if (n.includes("queijo") || n.includes("lacticinio") || n.includes("laticinio")) return "egg-outline";
  if (n.includes("higien")) return "rose-outline";
  if (n.includes("limpeza")) return "sparkles-outline";
  if (n.includes("merceari") || n.includes("matin")) return "basket-outline";
  if (n.includes("padari") || n.includes("pão")) return "cafe-outline";
  if (n.includes("frio") || n.includes("congel")) return "snow-outline";
  if (n.includes("carne") || n.includes("açoug") || n.includes("acoug")) return "restaurant-outline";
  if (n.includes("horti") || n.includes("fruta") || n.includes("verdura")) return "leaf-outline";
  return "pricetag-outline";
}

export default function HomeScreen() {
  const router = useRouter();
  const { customer, isClubMember } = useStore();
  const { categories, products, loading, error, reload } = useCatalog();

  const featured = useMemo(
    () => products.filter((p) => p.club_price && p.club_price < p.regular_price).slice(0, 6),
    [products],
  );
  const popular = useMemo(() => products.slice(0, 6), [products]);

  const totalSavings = useMemo(
    () =>
      featured.reduce((s, p) => (p.club_price ? s + (p.regular_price - p.club_price) : s), 0),
    [featured],
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerCenter}>
          <MoriahLogo size={72} variant="white" />
          {isClubMember && (
            <View style={styles.clubBadge}>
              <Ionicons name="checkmark-circle" size={14} color={colors.white} />
              <Text style={styles.clubBadgeText}>Clube ATIVO</Text>
            </View>
          )}
        </View>

        <Pressable testID="home-search-input" onPress={() => router.push("/search")} style={styles.searchPill}>
          <Ionicons name="search" size={18} color={colors.textHint} />
          <TextInput
            editable={false}
            pointerEvents="none"
            placeholder="Buscar produtos..."
            placeholderTextColor={colors.textHint}
            style={styles.searchInput}
          />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.primary} />}
      >
        {/* CTA Entrar / Cadastrar — só aparece quando o cliente NÃO está logado */}
        {!customer && (
          <View testID="home-auth-cta" style={styles.authCard}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.authTitle}>Já é cliente?</Text>
              <Text style={styles.authSub}>Entre com seu CPF para ver suas economias</Text>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Pressable
                testID="home-login-btn"
                onPress={() => router.push("/login")}
                style={styles.authBtnPrimary}
              >
                <Ionicons name="log-in-outline" size={14} color={colors.white} />
                <Text style={styles.authBtnPrimaryText}>Entrar</Text>
              </Pressable>
              <Pressable
                testID="home-signup-btn"
                onPress={() => router.push("/register")}
                style={styles.authBtnOutline}
              >
                <Text style={styles.authBtnOutlineText}>Cadastrar</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Hero clube */}
        {!isClubMember && (
          <Pressable
            testID="home-join-club-cta"
            onPress={() => router.push(customer ? "/club-terms" : "/register")}
            style={styles.heroCard}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.heroTitle}>Junte-se ao Clube Moriah</Text>
              <Text style={styles.heroSub}>Descontos exclusivos para membros em centenas de produtos.</Text>
              <View style={styles.heroBtn}>
                <Text style={styles.heroBtnText}>Cadastrar grátis</Text>
                <Ionicons name="arrow-forward" size={14} color={colors.primaryDark} />
              </View>
            </View>
            <Ionicons name="ribbon" size={64} color={colors.primaryDark} style={{ opacity: 0.4 }} />
          </Pressable>
        )}

        {isClubMember && totalSavings > 0 && (
          <View style={styles.savingsBanner} testID="home-savings-banner">
            <Ionicons name="cash-outline" size={20} color={colors.primaryDark} />
            <Text style={styles.savingsText}>
              Você está economizando até{" "}
              <Text style={{ fontWeight: "800" }}>{formatBRL(totalSavings)}</Text> nos destaques de hoje
            </Text>
          </View>
        )}

        {/* Categorias */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Categorias</Text>
            <Pressable testID="home-see-all-categories" onPress={() => router.push("/(tabs)/categories")}>
              <Text style={styles.seeAll}>Ver todas</Text>
            </Pressable>
          </View>
          <FlatList
            data={categories}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 12, paddingHorizontal: spacing.lg }}
            keyExtractor={(c) => c.id}
            renderItem={({ item }) => (
              <Pressable
                testID={`home-category-${item.id}`}
                onPress={() => router.push(`/category/${item.id}`)}
                style={styles.catCard}
              >
                <View style={styles.catIcon}>
                  <Ionicons
                    name={iconForCategory(item)}
                    size={24}
                    color={colors.primaryDark}
                  />
                </View>
                <Text style={styles.catName} numberOfLines={2}>{item.name}</Text>
              </Pressable>
            )}
          />
        </View>

        {/* Ofertas do Clube */}
        {featured.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>🏷️ Ofertas do Clube</Text>
            </View>
            <FlatList
              data={featured}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 12, paddingHorizontal: spacing.lg }}
              keyExtractor={(p) => p.id}
              renderItem={({ item }) => (
                <View style={{ width: 160 }}>
                  <ProductCard product={item} />
                </View>
              )}
            />
          </View>
        )}

        {/* Mais comprados */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Mais comprados</Text>
          </View>
          <View style={styles.grid}>
            {popular.map((p) => (
              <View key={p.id} style={{ width: "48%" }}>
                <ProductCard product={p} />
              </View>
            ))}
          </View>
        </View>

        {error ? (
          <Text style={{ color: colors.savings, padding: spacing.lg, textAlign: "center" }}>
            {error}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerCenter: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: spacing.xs,
  },
  brand: { color: colors.white, fontSize: fontSize.heading, fontWeight: "800" },
  brandSub: { color: colors.white, opacity: 0.85, fontSize: fontSize.small },
  clubBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  clubBadgeText: { color: colors.white, fontWeight: "800", fontSize: 11, letterSpacing: 0.3 },
  iconBtn: { padding: 8 },
  // CTA Entrar / Cadastrar (home, quando não logado)
  authCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.white,
    borderRadius: radii.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  authTitle: { color: colors.textPrimary, fontWeight: "800", fontSize: fontSize.body },
  authSub: { color: colors.textSecondary, fontSize: 12 },
  authBtnPrimary: {
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.pill,
  },
  authBtnPrimaryText: { color: colors.white, fontWeight: "800", fontSize: 13 },
  authBtnOutline: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.white,
  },
  authBtnOutlineText: { color: colors.primaryDark, fontWeight: "800", fontSize: 13 },
  searchPill: {
    marginTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    height: 44,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: fontSize.body, color: colors.textPrimary },
  heroCard: {
    margin: spacing.lg,
    backgroundColor: colors.primaryLight,
    borderRadius: radii.lg,
    padding: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    ...shadow.card,
  },
  heroTitle: { color: colors.primaryDark, fontWeight: "800", fontSize: fontSize.heading },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.small },
  heroBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.white,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    alignSelf: "flex-start",
    marginTop: 8,
  },
  heroBtnText: { color: colors.primaryDark, fontWeight: "700", fontSize: fontSize.small },
  savingsBanner: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.primaryLight,
    padding: spacing.md,
    borderRadius: radii.md,
  },
  savingsText: { flex: 1, color: colors.primaryDark, fontSize: fontSize.small },
  section: { marginTop: spacing.lg, gap: spacing.md },
  sectionHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
  },
  sectionTitle: { fontSize: fontSize.title, fontWeight: "800", color: colors.textPrimary },
  seeAll: { color: colors.primary, fontWeight: "700" },
  catCard: { width: 92, alignItems: "center", gap: 6 },
  catIcon: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: colors.primaryLight,
    alignItems: "center", justifyContent: "center",
  },
  catName: { fontSize: 12, color: colors.textPrimary, textAlign: "center", fontWeight: "600" },
  grid: {
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
});
