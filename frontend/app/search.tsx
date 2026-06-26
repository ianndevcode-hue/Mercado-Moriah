// Busca de produtos
import React, { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, spacing } from "@/src/theme";
import { useCatalog } from "@/src/store";
import { EmptyState, ProductCard } from "@/src/components";

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { products } = useCatalog();

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.brand && p.brand.toLowerCase().includes(q)),
    );
  }, [query, products]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.header}>
          <Pressable testID="search-back" onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.white} />
          </Pressable>
          <View style={styles.searchPill}>
            <Ionicons name="search" size={18} color={colors.textHint} />
            <TextInput
              testID="search-input"
              value={query}
              onChangeText={setQuery}
              autoFocus
              placeholder="Buscar produto, marca..."
              placeholderTextColor={colors.textHint}
              style={styles.input}
              returnKeyType="search"
            />
            {!!query && (
              <Pressable onPress={() => setQuery("")} testID="search-clear">
                <Ionicons name="close-circle" size={18} color={colors.textHint} />
              </Pressable>
            )}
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
            <EmptyState
              icon="search-outline"
              title={query ? "Nenhum produto encontrado" : "Comece a digitar"}
              subtitle={query ? "Tente um termo diferente ou explore as categorias." : "Busque produtos por nome ou marca."}
            />
          }
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.primary,
    padding: spacing.lg,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  backBtn: { padding: 4 },
  searchPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    height: 44,
    gap: 8,
  },
  input: { flex: 1, fontSize: fontSize.body, color: colors.textPrimary },
});
