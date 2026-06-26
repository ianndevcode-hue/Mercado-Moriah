// Lista de categorias
import React from "react";
import { FlatList, Pressable, StyleSheet, Text, View, RefreshControl } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, shadow, spacing } from "@/src/theme";
import { useCatalog } from "@/src/store";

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

export default function CategoriesScreen() {
  const router = useRouter();
  const { categories, products, loading, reload } = useCatalog();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Categorias</Text>
        <Text style={styles.subtitle}>Explore o catálogo completo</Text>
      </View>

      <FlatList
        data={categories}
        numColumns={2}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: spacing.xxl }}
        columnWrapperStyle={{ gap: 12 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.primary} />}
        renderItem={({ item }) => {
          const count = products.filter((p) => p.category_id === item.id).length;
          return (
            <Pressable
              testID={`category-card-${item.id}`}
              onPress={() => router.push(`/category/${item.id}`)}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.iconBox}>
                <Ionicons
                  name={iconForCategory(item)}
                  size={32}
                  color={colors.primaryDark}
                />
              </View>
              <Text style={styles.cardName}>{item.name}</Text>
              <Text style={styles.cardCount}>{count} produtos</Text>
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
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: spacing.lg,
    alignItems: "center",
    gap: 8,
    ...shadow.card,
  },
  iconBox: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: colors.primaryLight,
    alignItems: "center", justifyContent: "center",
  },
  cardName: { fontSize: fontSize.body, fontWeight: "700", color: colors.textPrimary, textAlign: "center" },
  cardCount: { fontSize: fontSize.small, color: colors.textSecondary },
});
