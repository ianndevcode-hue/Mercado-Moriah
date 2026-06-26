// Recebimento NF-e — Upload XML + Parsing + Conferência cega
import React, { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AdminShell } from "@/src/admin-shell";
import { adminApi } from "@/src/admin-api";
import { colors, fontSize, radii, shadow, spacing } from "@/src/theme";
import { formatBRL } from "@/src/api";

type Step = "upload" | "review" | "blind" | "compare";

export default function AdminRecebimento() {
  const [step, setStep] = useState<Step>("upload");
  const [xml, setXml] = useState("");
  const [parsed, setParsed] = useState<any>(null);
  const [recvId, setRecvId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [conferido, setConferido] = useState<Record<string, string>>({});
  const [conferente, setConferente] = useState("");
  const [relatorio, setRelatorio] = useState<any>(null);

  const onParse = async () => {
    setErr(null);
    setBusy(true);
    try {
      const p = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL?.replace(/\/$/, "")}/api/admin/recebimento/xml/parse`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(typeof localStorage !== "undefined" && localStorage.getItem("moriah.admin.token")) || ""}`,
        },
        body: JSON.stringify({ xml }),
      });
      const j = await p.json();
      if (!p.ok) throw new Error(j.detail || "Erro");
      setParsed(j);
      setStep("review");
    } catch (e: any) {
      setErr(e?.message || "Falha ao processar XML.");
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (file: File) => {
    const text = await file.text();
    setXml(text);
  };

  const onSave = async () => {
    setBusy(true);
    try {
      const r = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL?.replace(/\/$/, "")}/api/admin/recebimento/xml/save`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(typeof localStorage !== "undefined" && localStorage.getItem("moriah.admin.token")) || ""}`,
        },
        body: JSON.stringify({ parsed }),
      });
      const j = await r.json();
      setRecvId(j.id);
      setStep("blind");
    } catch (e: any) {
      setErr(e?.message || "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  };

  const onConferir = async () => {
    if (!recvId) return;
    setBusy(true);
    try {
      const conf = Object.entries(conferido)
        .filter(([, v]) => v && parseFloat(v) > 0)
        .map(([key, v]) => ({ codigo: key, qtd: parseFloat(v) }));
      const r = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL?.replace(/\/$/, "")}/api/admin/recebimento/${recvId}/conferir`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(typeof localStorage !== "undefined" && localStorage.getItem("moriah.admin.token")) || ""}`,
        },
        body: JSON.stringify({ conferido: conf, conferente }),
      });
      const j = await r.json();
      setRelatorio(j);
      setStep("compare");
    } catch (e: any) {
      setErr(e?.message || "Falha");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell title="Recebimento NF-e + Conferência Cega">
      {/* Stepper */}
      <View style={styles.stepper}>
        {[
          { k: "upload", l: "Upload XML" },
          { k: "review", l: "Revisar Itens" },
          { k: "blind", l: "Conferência Cega" },
          { k: "compare", l: "Resultado" },
        ].map((s, i) => (
          <View key={s.k} style={styles.stepRow}>
            <View style={[styles.stepCircle, step === s.k && styles.stepActive]}>
              <Text style={[styles.stepNum, step === s.k && { color: colors.white }]}>{i + 1}</Text>
            </View>
            <Text style={[styles.stepLabel, step === s.k && { fontWeight: "800", color: colors.primaryDark }]}>{s.l}</Text>
            {i < 3 && <View style={styles.stepLine} />}
          </View>
        ))}
      </View>

      {err ? (
        <View style={styles.errBox}>
          <Ionicons name="warning-outline" size={18} color={colors.savings} />
          <Text style={{ color: colors.savings, flex: 1 }}>{err}</Text>
        </View>
      ) : null}

      {step === "upload" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Envie o XML da NF-e do fornecedor</Text>
          <Text style={styles.cardSub}>Modelo 55 (NF-e). O sistema vai detectar fardos/caixas automaticamente.</Text>

          {Platform.OS === "web" && (
            <View style={styles.uploadBox}>
              <Ionicons name="cloud-upload-outline" size={42} color={colors.primary} />
              <Text style={{ color: colors.textPrimary, fontWeight: "700", marginTop: 8 }}>
                Selecione o arquivo XML
              </Text>
              <input
                type="file"
                accept=".xml,text/xml"
                onChange={(e: any) => {
                  const f = e.target.files?.[0];
                  if (f) onFile(f);
                }}
                style={{ marginTop: 12 }}
                data-testid="recv-file-input"
              />
            </View>
          )}

          <Text style={[styles.cardSub, { marginTop: 12 }]}>Ou cole o XML aqui:</Text>
          <TextInput
            testID="recv-xml-textarea"
            value={xml}
            onChangeText={setXml}
            multiline
            placeholder="<?xml version='1.0'?>..."
            placeholderTextColor={colors.textHint}
            style={styles.textarea}
          />
          <Pressable
            testID="recv-parse-btn"
            onPress={busy || !xml ? undefined : onParse}
            style={[styles.btn, (busy || !xml) && { opacity: 0.5 }]}
          >
            <Ionicons name="document-text" size={18} color={colors.white} />
            <Text style={styles.btnText}>{busy ? "Processando..." : "Processar NF-e"}</Text>
          </Pressable>
        </View>
      )}

      {step === "review" && parsed && (
        <View style={{ gap: spacing.md }}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>NF-e Nº {parsed.header.numero} · Série {parsed.header.serie}</Text>
            <View style={styles.kvRow}>
              <Text style={styles.k}>Emitente</Text>
              <Text style={styles.v}>{parsed.header.nome_emit}</Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.k}>CNPJ</Text>
              <Text style={styles.v}>{parsed.header.cnpj_emit}</Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.k}>Valor Total</Text>
              <Text style={[styles.v, { color: colors.primaryDark, fontWeight: "800" }]}>{formatBRL(parsed.header.valor_total)}</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Itens ({parsed.itens.length})</Text>
            {parsed.itens.map((it: any) => (
              <View key={it.n} style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={2}>{it.n}. {it.descricao}</Text>
                  <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                    <Tag color={it.tipo_embalagem === "fardo" ? colors.accent : (it.tipo_embalagem === "duvida" ? colors.savings : colors.primary)}>
                      {it.tipo_embalagem.toUpperCase()}
                    </Tag>
                    {it.fator_conversao > 1 && (
                      <Tag color={colors.primaryDark}>{it.qtd_com}× {it.un_com} = {it.qtd_unidades_total} {it.un_trib}</Tag>
                    )}
                    {it.ean_com && <Tag color={colors.textSecondary}>EAN: {it.ean_com}</Tag>}
                    {it.pdv_match?.found ? (
                      <Tag color={colors.success}>✓ PDV cód {it.pdv_match.codigo}</Tag>
                    ) : (
                      <Tag color={colors.savings}>Não encontrado no PDV</Tag>
                    )}
                  </View>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.itemTotal}>{formatBRL(it.valor_total)}</Text>
                  <Text style={styles.itemUnit}>{formatBRL(it.valor_unit_trib)}/{it.un_trib}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <Pressable testID="recv-back" onPress={() => setStep("upload")} style={[styles.btnOutline]}>
              <Text style={styles.btnOutlineText}>Voltar</Text>
            </Pressable>
            <Pressable testID="recv-save-btn" onPress={busy ? undefined : onSave} style={[styles.btn, { flex: 1 }, busy && { opacity: 0.5 }]}>
              <Ionicons name="checkmark-circle" size={18} color={colors.white} />
              <Text style={styles.btnText}>{busy ? "Salvando..." : "Iniciar Conferência Cega →"}</Text>
            </Pressable>
          </View>
        </View>
      )}

      {step === "blind" && parsed && (
        <View style={styles.card}>
          <View style={styles.warnBanner}>
            <Ionicons name="eye-off" size={20} color={colors.accent} />
            <Text style={{ color: colors.textPrimary, flex: 1, fontWeight: "600" }}>
              CONFERÊNCIA CEGA: digite a quantidade de unidades que VOCÊ contou, sem olhar a NF-e.
              O sistema vai comparar com o esperado e mostrar divergências.
            </Text>
          </View>
          <View style={{ marginTop: spacing.md, gap: 6 }}>
            <Text style={styles.label}>Nome do conferente</Text>
            <TextInput
              testID="conf-name"
              value={conferente}
              onChangeText={setConferente}
              placeholder="Funcionário do estoque"
              placeholderTextColor={colors.textHint}
              style={styles.input}
            />
          </View>

          {parsed.itens.map((it: any, idx: number) => {
            const key = String(it.pdv_match?.codigo || it.codigo_fornec || it.ean_com || idx);
            return (
              <View key={key} style={styles.blindRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={2}>{it.descricao}</Text>
                  <Text style={styles.itemUnit}>Esperado: oculto · Cód: {it.pdv_match?.codigo || it.codigo_fornec} · EAN: {it.ean_com || "—"}</Text>
                </View>
                <TextInput
                  testID={`conf-qty-${idx}`}
                  value={conferido[key] || ""}
                  onChangeText={(v) => setConferido((c) => ({ ...c, [key]: v.replace(/[^\d.]/g, "") }))}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textHint}
                  style={styles.qtyInput}
                />
                <Text style={styles.qtyUnit}>{it.un_trib || "un"}</Text>
              </View>
            );
          })}

          <View style={{ flexDirection: "row", gap: 12, marginTop: spacing.md }}>
            <Pressable onPress={() => setStep("review")} style={styles.btnOutline}>
              <Text style={styles.btnOutlineText}>Voltar</Text>
            </Pressable>
            <Pressable
              testID="recv-conferir-btn"
              onPress={busy ? undefined : onConferir}
              style={[styles.btn, { flex: 1 }, busy && { opacity: 0.5 }]}
            >
              <Ionicons name="checkmark-done-circle" size={18} color={colors.white} />
              <Text style={styles.btnText}>{busy ? "Comparando..." : "Comparar com NF-e"}</Text>
            </Pressable>
          </View>
        </View>
      )}

      {step === "compare" && relatorio && (
        <View style={{ gap: spacing.md }}>
          <View style={[styles.card, { backgroundColor: relatorio.resumo.acertos_pct === 100 ? colors.primaryLight : "#FEF7E0" }]}>
            <Text style={styles.cardTitle}>
              {relatorio.resumo.acertos_pct === 100 ? "✓ Conferência 100% OK!" : "⚠️ Divergências encontradas"}
            </Text>
            <View style={[styles.kvRow]}>
              <Text style={styles.k}>OK</Text>
              <Text style={[styles.v, { color: colors.primaryDark, fontWeight: "800" }]}>{relatorio.resumo.ok} itens</Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.k}>Divergentes</Text>
              <Text style={[styles.v, { color: colors.accent, fontWeight: "800" }]}>{relatorio.resumo.divergentes}</Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.k}>Faltando</Text>
              <Text style={[styles.v, { color: colors.savings, fontWeight: "800" }]}>{relatorio.resumo.faltando}</Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.k}>Não esperados</Text>
              <Text style={[styles.v, { color: colors.accent, fontWeight: "800" }]}>{relatorio.resumo.nao_esperados}</Text>
            </View>
          </View>

          {relatorio.divergentes.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Divergências de quantidade</Text>
              {relatorio.divergentes.map((d: any, i: number) => (
                <View key={i} style={styles.itemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName} numberOfLines={1}>{d.descricao || d.codigo}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>NF: {d.qtd_esperada} · Contado: {d.qtd_conferida}</Text>
                    <Text style={{ color: d.diferenca > 0 ? colors.accent : colors.savings, fontWeight: "800" }}>
                      {d.diferenca > 0 ? "+" : ""}{d.diferenca}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {relatorio.faltando.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Itens NÃO entregues (constam na NF mas não recebidos)</Text>
              {relatorio.faltando.map((f: any, i: number) => (
                <View key={i} style={styles.itemRow}>
                  <Text style={styles.itemName} numberOfLines={1}>{f.descricao || f.codigo}</Text>
                  <Text style={{ color: colors.savings, fontWeight: "800" }}>{f.qtd_esperada} {f.un_trib || ""}</Text>
                </View>
              ))}
            </View>
          )}

          <Pressable
            testID="recv-new"
            onPress={() => {
              setXml(""); setParsed(null); setRecvId(null); setConferido({}); setRelatorio(null); setStep("upload");
            }}
            style={styles.btn}
          >
            <Ionicons name="add-circle-outline" size={18} color={colors.white} />
            <Text style={styles.btnText}>Novo recebimento</Text>
          </Pressable>
        </View>
      )}
    </AdminShell>
  );
}

function Tag({ children, color }: { children: any; color: string }) {
  return (
    <View style={{ backgroundColor: color + "20", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 }}>
      <Text style={{ color, fontSize: 11, fontWeight: "700" }}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: "row", alignItems: "center", marginBottom: spacing.lg, flexWrap: "wrap", gap: 8 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.divider, alignItems: "center", justifyContent: "center" },
  stepActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepNum: { fontWeight: "800", color: colors.textSecondary },
  stepLabel: { color: colors.textSecondary, fontWeight: "600", fontSize: 12 },
  stepLine: { width: 24, height: 2, backgroundColor: colors.divider },

  card: { backgroundColor: colors.white, padding: spacing.lg, borderRadius: radii.md, gap: 10, ...shadow.card },
  cardTitle: { fontSize: fontSize.title, fontWeight: "800", color: colors.textPrimary },
  cardSub: { color: colors.textSecondary, fontSize: fontSize.small },

  uploadBox: { padding: 32, backgroundColor: colors.bg, borderRadius: radii.md, alignItems: "center", borderStyle: "dashed", borderWidth: 2, borderColor: colors.divider },

  textarea: { backgroundColor: colors.bg, borderRadius: radii.md, padding: spacing.md, minHeight: 120, fontSize: 12, fontFamily: "monospace" as any, color: colors.textPrimary },

  btn: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: colors.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: radii.md, justifyContent: "center" },
  btnText: { color: colors.white, fontWeight: "700" },
  btnOutline: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: radii.md, borderWidth: 1.5, borderColor: colors.divider, alignItems: "center", justifyContent: "center" },
  btnOutlineText: { color: colors.textSecondary, fontWeight: "700" },

  kvRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  k: { color: colors.textSecondary },
  v: { color: colors.textPrimary, fontWeight: "600" },

  itemRow: { flexDirection: "row", paddingVertical: spacing.sm, borderTopWidth: 1, borderColor: colors.divider, gap: 8, alignItems: "center" },
  itemName: { color: colors.textPrimary, fontWeight: "600" },
  itemTotal: { color: colors.textPrimary, fontWeight: "800" },
  itemUnit: { color: colors.textSecondary, fontSize: 11 },

  blindRow: { flexDirection: "row", paddingVertical: spacing.sm, borderTopWidth: 1, borderColor: colors.divider, gap: 12, alignItems: "center" },
  qtyInput: { width: 80, backgroundColor: colors.white, borderRadius: radii.md, borderWidth: 2, borderColor: colors.primary, paddingHorizontal: 10, paddingVertical: 10, fontSize: 18, fontWeight: "800", color: colors.primaryDark, textAlign: "center" },
  qtyUnit: { color: colors.textSecondary, width: 40, fontWeight: "700" },

  label: { color: colors.textSecondary, fontWeight: "600", fontSize: fontSize.small },
  input: { backgroundColor: colors.white, borderRadius: radii.md, borderWidth: 1, borderColor: colors.divider, paddingHorizontal: 12, paddingVertical: 10 },

  warnBanner: { flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: "#FEF7E0", padding: spacing.md, borderRadius: radii.md, borderLeftWidth: 4, borderLeftColor: colors.accent },
  errBox: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: "#FEF2F2", padding: spacing.md, borderRadius: radii.md, marginBottom: spacing.md },
});
