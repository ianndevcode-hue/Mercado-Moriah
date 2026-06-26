// Checkout — entrega/retirada, pagamento, finalizar
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontSize, radii, shadow, spacing } from "@/src/theme";
import { useStore } from "@/src/store";
import { api, formatBRL } from "@/src/api";
import { PrimaryButton } from "@/src/components";

type DeliveryType = "delivery" | "pickup";
type PaymentMethod = "pix" | "credit" | "debit" | "cash";

const DELIVERIES: { id: DeliveryType; label: string; icon: any; sub: string }[] = [
  { id: "delivery", label: "Entrega", icon: "bicycle-outline", sub: "Receba em casa" },
  { id: "pickup", label: "Retirar na loja", icon: "storefront-outline", sub: "Retire no balcão" },
];

const PAYMENTS: { id: PaymentMethod; label: string; icon: any }[] = [
  { id: "pix", label: "PIX", icon: "qr-code-outline" },
  { id: "credit", label: "Crédito", icon: "card-outline" },
  { id: "debit", label: "Débito", icon: "card-outline" },
  { id: "cash", label: "Dinheiro", icon: "cash-outline" },
];

export default function CheckoutScreen() {
  const router = useRouter();
  const { cart, cartSubtotal, cartClubDiscount, cartTotal, isClubMember, customer, clearCart, addOrder } = useStore();
  const [delivery, setDelivery] = useState<DeliveryType>("delivery");
  const [payment, setPayment] = useState<PaymentMethod>("pix");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!customer) {
    router.replace("/register?next=/checkout");
    return null;
  }
  if (cart.length === 0) {
    router.replace("/(tabs)/cart");
    return null;
  }

  const onSubmit = async () => {
    setErr(null);
    try {
      setBusy(true);
      const order = await api.submitOrder({
        customer_pdv_id: customer.pdv_customer_id,
        customer_cpf: customer.cpf,
        delivery_type: delivery,
        payment_method: payment,
        items: cart.map((l) => ({
          pdv_product_id: l.product.pdv_product_id,
          quantity: l.quantity,
          regular_unit_price: l.product.regular_price,
          club_unit_price: l.product.club_price ?? l.product.regular_price,
        })),
      });
      await addOrder(order);
      await clearCart();
      router.replace(`/order-success?id=${encodeURIComponent(order.external_order_id)}`);
    } catch (e: any) {
      setErr(e?.message || "Falha ao finalizar pedido.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable testID="checkout-back" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.white} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Finalizar pedido</Text>
          <Text style={styles.subtitle}>Olá, {customer.name.split(" ")[0]}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 200 }}>
        {/* Entrega */}
        <Text style={styles.section}>Como deseja receber?</Text>
        <View style={styles.optionRow}>
          {DELIVERIES.map((d) => {
            const active = delivery === d.id;
            return (
              <Pressable
                key={d.id}
                testID={`checkout-delivery-${d.id}`}
                onPress={() => setDelivery(d.id)}
                style={[styles.option, active && styles.optionActive]}
              >
                <Ionicons name={d.icon} size={26} color={active ? colors.primaryDark : colors.textSecondary} />
                <Text style={[styles.optionLabel, active && { color: colors.primaryDark }]}>{d.label}</Text>
                <Text style={styles.optionSub}>{d.sub}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Pagamento */}
        <Text style={styles.section}>Forma de pagamento</Text>
        <View style={styles.payRow}>
          {PAYMENTS.map((p) => {
            const active = payment === p.id;
            return (
              <Pressable
                key={p.id}
                testID={`checkout-payment-${p.id}`}
                onPress={() => setPayment(p.id)}
                style={[styles.payOption, active && styles.payActive]}
              >
                <Ionicons name={p.icon} size={20} color={active ? colors.primaryDark : colors.textSecondary} />
                <Text style={[styles.payLabel, active && { color: colors.primaryDark }]}>{p.label}</Text>
                {active && <Ionicons name="checkmark-circle" size={16} color={colors.primary} style={{ marginLeft: "auto" }} />}
              </Pressable>
            );
          })}
        </View>

        {/* Resumo */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Resumo do pedido</Text>
          {cart.map((l) => {
            const hasClub = l.product.club_price != null && l.product.club_price < l.product.regular_price;
            const unit = isClubMember && hasClub ? l.product.club_price! : l.product.regular_price;
            return (
              <View key={l.product.id} style={styles.summaryLine}>
                <Text style={styles.summaryName} numberOfLines={1}>
                  {l.quantity}x {l.product.name}
                </Text>
                <Text style={styles.summaryValue}>{formatBRL(unit * l.quantity)}</Text>
              </View>
            );
          })}
          <View style={styles.summarySep} />
          <SumRow label="Subtotal" value={formatBRL(cartSubtotal)} />
          {cartClubDiscount > 0 && (
            <SumRow label="Desconto Clube" value={`-${formatBRL(cartClubDiscount)}`} color={colors.primaryDark} />
          )}
          <SumRow label="Total" value={formatBRL(cartTotal)} bold large />
        </View>

        {err ? (
          <View style={styles.errBox}>
            <Ionicons name="warning-outline" size={18} color={colors.savings} />
            <Text style={{ color: colors.savings, flex: 1 }}>{err}</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          testID="checkout-confirm-btn"
          title={busy ? "Enviando..." : `Confirmar — ${formatBRL(cartTotal)}`}
          icon="checkmark-circle-outline"
          disabled={busy}
          onPress={onSubmit}
        />
      </View>
    </SafeAreaView>
  );
}

function SumRow({ label, value, color, bold, large }: { label: string; value: string; color?: string; bold?: boolean; large?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
      <Text style={{ color: color || colors.textSecondary, fontWeight: bold ? "800" : "400", fontSize: large ? fontSize.title : fontSize.body }}>{label}</Text>
      <Text style={{ color: color || (bold ? colors.primary : colors.textPrimary), fontWeight: bold ? "800" : "600", fontSize: large ? fontSize.heading : fontSize.body }}>{value}</Text>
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
  section: { fontWeight: "800", color: colors.textPrimary, fontSize: fontSize.title, marginTop: 4 },
  optionRow: { flexDirection: "row", gap: 12 },
  option: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: spacing.md,
    alignItems: "center",
    gap: 4,
    borderWidth: 2,
    borderColor: "transparent",
    ...shadow.card,
  },
  optionActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  optionLabel: { fontWeight: "800", color: colors.textPrimary, fontSize: fontSize.body },
  optionSub: { color: colors.textSecondary, fontSize: 11 },
  payRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  payOption: {
    flexBasis: "48%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 2,
    borderColor: "transparent",
    ...shadow.card,
  },
  payActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  payLabel: { fontWeight: "700", color: colors.textPrimary, fontSize: fontSize.body },
  summaryCard: { backgroundColor: colors.card, borderRadius: radii.md, padding: spacing.md, ...shadow.card },
  summaryTitle: { fontWeight: "800", color: colors.textPrimary, fontSize: fontSize.title, marginBottom: 8 },
  summaryLine: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  summaryName: { flex: 1, color: colors.textPrimary, marginRight: 8, fontSize: fontSize.small },
  summaryValue: { fontWeight: "700", color: colors.textPrimary, fontSize: fontSize.small },
  summarySep: { height: 1, backgroundColor: colors.divider, marginVertical: 8 },
  errBox: { flexDirection: "row", gap: 8, backgroundColor: "#FEF2F2", padding: spacing.md, borderRadius: radii.md, alignItems: "center" },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    padding: spacing.lg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    ...shadow.floating,
  },
});
