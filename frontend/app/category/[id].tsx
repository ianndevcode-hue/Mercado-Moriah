// Lista de produtos por categoria
import React, { useMemo } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, spacing } from "@/src/theme";
import { useCatalog } from "@/src/store";
import { EmptyState, ProductCard } from "@/src/components";

export default function CategoryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { categories, products, loading } = useCatalog();

  const category = categories.find((c) => c.id === id);
  const list = useMemo(() => products.filter((p) => p.category_id === id), [products, id]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable testID="category-back" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.white} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{category?.name || "Categoria"}</Text>
          <Text style={styles.subtitle}>{list.length} {list.length === 1 ? "produto" : "produtos"}</Text>
        </View>
      </View>

      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
        numColumns={2}
        contentContainerStyle={{ padding: spacing.lg, gap: 12, paddingBottom: spacing.xxl }}
        columnWrapperStyle={{ gap: 12 }}
        renderItem={({ item }) => (
          <View style={{ width: "48%" }}>
            <ProductCard product={item} />
          </View>
        )}
        ListEmptyComponent={
          !loading ? (
            <EmptyState
              icon="cube-outline"
              title="Sem produtos por aqui"
              subtitle="Tente outra categoria ou volte mais tarde."
            />
          ) : null
        }
      />
    </SafeAreaView>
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
});
