// Regulamento Clube Moriah
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, shadow, spacing } from "@/src/theme";
import { useStore } from "@/src/store";
import { PrimaryButton } from "@/src/components";

const BENEFITS = [
  { icon: "pricetag", title: "Preços de membro", text: "Descontos exclusivos em centenas de produtos diariamente." },
  { icon: "cash", title: "Economia mensal", text: "Em média, R$ 80 a R$ 200 por mês em compras essenciais." },
  { icon: "gift", title: "Promoções especiais", text: "Acesso prioritário a ofertas relâmpago e brindes." },
  { icon: "storefront", title: "Vale online e na loja", text: "Mesmo benefício comprando pelo app ou no caixa físico." },
];

export default function ClubTermsScreen() {
  const router = useRouter();
  const { customer } = useStore();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable testID="club-back" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.white} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Clube Moriah</Text>
          <Text style={styles.subtitle}>Benefícios & Regulamento</Text>
        </View>
        <Ionicons name="ribbon" size={28} color={colors.white} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 120 }}>
        <Text style={styles.section}>Por que ser membro?</Text>
        {BENEFITS.map((b) => (
          <View key={b.title} style={styles.benefit}>
            <View style={styles.benefitIcon}>
              <Ionicons name={b.icon as any} size={22} color={colors.primaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.benefitTitle}>{b.title}</Text>
              <Text style={styles.benefitText}>{b.text}</Text>
            </View>
          </View>
        ))}

        <Text style={styles.section}>Regulamento resumido</Text>
        <View style={styles.card}>
          <Bullet text="A adesão ao Clube Moriah é gratuita e exclusiva para pessoas físicas com CPF válido." />
          <Bullet text="Os descontos do Clube são aplicáveis apenas a produtos sinalizados como “Preço Clube”, na loja física e no app." />
          <Bullet text="Cada CPF pode realizar compras observando os limites de quantidade por item, conforme cada promoção." />
          <Bullet text="O Mercado Moriah pode alterar regras, preços e produtos participantes a qualquer momento." />
          <Bullet text="Promoções têm validade limitada e podem variar conforme estoque." />
          <Bullet text="Em caso de devolução, o valor restituído é o efetivamente pago." />
        </View>

        {!customer && (
          <PrimaryButton
            testID="club-register-btn"
            title="Quero ser membro agora"
            icon="person-add-outline"
            onPress={() => router.push("/register")}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
      <Ionicons name="checkmark-circle" size={16} color={colors.primary} style={{ marginTop: 2 }} />
      <Text style={{ flex: 1, color: colors.textPrimary, lineHeight: 20, fontSize: fontSize.small }}>{text}</Text>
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
  section: { fontSize: fontSize.title, fontWeight: "800", color: colors.textPrimary, marginTop: spacing.sm },
  benefit: { flexDirection: "row", gap: 12, backgroundColor: colors.card, padding: spacing.md, borderRadius: radii.md, ...shadow.card },
  benefitIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center" },
  benefitTitle: { fontWeight: "800", color: colors.textPrimary, fontSize: fontSize.body },
  benefitText: { color: colors.textSecondary, fontSize: fontSize.small, marginTop: 2, lineHeight: 18 },
  card: { backgroundColor: colors.card, padding: spacing.md, borderRadius: radii.md, ...shadow.card },
});
