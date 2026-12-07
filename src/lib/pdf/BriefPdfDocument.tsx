import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { BriefRecord } from "../types";
import { NICHE_LABELS } from "../checklists";

const styles = StyleSheet.create({
  page: {
    backgroundColor: "#1a1512",
    color: "#f8f5f2",
    padding: 40,
    fontFamily: "Helvetica",
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: "#d4af37",
    paddingBottom: 14,
    marginBottom: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  brand: {
    fontSize: 10,
    letterSpacing: 4,
    color: "#d4af37",
    marginBottom: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#f8f5f2",
  },
  meta: {
    fontSize: 9,
    color: "#c8bfb6",
    textAlign: "right",
  },
  summaryRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  statBox: {
    flex: 1,
    backgroundColor: "#241d19",
    borderWidth: 1,
    borderColor: "#3d3129",
    padding: 10,
    borderRadius: 4,
  },
  statLabel: {
    fontSize: 8,
    letterSpacing: 1.5,
    color: "#c8bfb6",
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#d4af37",
  },
  sectionTitle: {
    fontSize: 11,
    letterSpacing: 2,
    color: "#d4af37",
    marginTop: 12,
    marginBottom: 8,
    textTransform: "uppercase",
  },
  card: {
    backgroundColor: "#241d19",
    borderWidth: 1,
    borderColor: "#3d3129",
    padding: 10,
    borderRadius: 4,
    marginBottom: 8,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#f8f5f2",
  },
  badgeConfirmed: {
    fontSize: 8,
    color: "#34d399",
  },
  badgeAmber: {
    fontSize: 8,
    color: "#f59e0b",
  },
  badgeRed: {
    fontSize: 8,
    color: "#f87171",
  },
  bodyText: {
    fontSize: 9.5,
    color: "#e2dad2",
    lineHeight: 1.45,
  },
  assumptionText: {
    fontSize: 9,
    color: "#e69c5d",
    marginTop: 4,
    lineHeight: 1.4,
  },
  sourceBox: {
    backgroundColor: "#14100d",
    borderWidth: 1,
    borderColor: "#3d3129",
    padding: 12,
    borderRadius: 4,
  },
  footer: {
    marginTop: 24,
    borderTopWidth: 1,
    borderTopColor: "#3d3129",
    paddingTop: 8,
    fontSize: 8,
    color: "#9e9389",
    flexDirection: "row",
    justifyContent: "space-between",
  },
});

export function BriefPdfDocument({ brief }: { brief: BriefRecord }) {
  const confirmed = brief.gaps.filter((g) => g.status === "confirmed");
  const open = brief.gaps.filter((g) => g.status !== "confirmed");
  const riskHours = open.reduce((sum, g) => sum + g.guess_cost_hours, 0);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>BRIEFREADY • LOCKED SPECIFICATION</Text>
            <Text style={styles.title}>{brief.title}</Text>
          </View>
          <View>
            <Text style={styles.meta}>
              Specialty: {brief.specialty || NICHE_LABELS[brief.project_type]}
            </Text>
            <Text style={styles.meta}>Status: {brief.status.toUpperCase()}</Text>
            <Text style={styles.meta}>
              Locked: {new Date().toLocaleDateString("en-US")}
            </Text>
          </View>
        </View>

        <View style={styles.summaryRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>CONFIRMED</Text>
            <Text style={styles.statValue}>{confirmed.length}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>OPEN ASSUMPTIONS</Text>
            <Text style={styles.statValue}>{open.length}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>RISK EXPOSURE</Text>
            <Text style={styles.statValue}>{riskHours} hrs</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Confirmed Scope & Approved Items</Text>
        {confirmed.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.bodyText}>No items confirmed yet.</Text>
          </View>
        ) : (
          confirmed.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardLabel}>{item.label}</Text>
                <Text style={styles.badgeConfirmed}>CONFIRMED</Text>
              </View>
              <Text style={styles.bodyText}>
                Verified Evidence: &ldquo;{item.quote || item.client_answer}&rdquo;
              </Text>
            </View>
          ))
        )}

        <Text style={styles.sectionTitle}>Assumption Ledger (Unresolved Gaps)</Text>
        {open.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.bodyText}>
              All checklist requirements confirmed. Zero open assumptions.
            </Text>
          </View>
        ) : (
          open.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardLabel}>
                  {item.label} ({item.guess_cost_hours}h risk)
                </Text>
                <Text
                  style={
                    item.status === "amber" ? styles.badgeAmber : styles.badgeRed
                  }
                >
                  {item.status === "amber" ? "AMBER / VAGUE" : "RED / NOT SAID"}
                </Text>
              </View>
              {item.question_text ? (
                <Text style={styles.bodyText}>Q: {item.question_text}</Text>
              ) : null}
              {item.assumption_text ? (
                <Text style={styles.assumptionText}>{item.assumption_text}</Text>
              ) : null}
            </View>
          ))
        )}

        <Text style={styles.sectionTitle}>Verbatim Client Source Record</Text>
        <View style={styles.sourceBox}>
          <Text style={styles.bodyText}>{brief.source_text}</Text>
        </View>

        <View style={styles.footer}>
          <Text>BriefReady Anti-Hallucination Intake Engine</Text>
          <Text>Brief ID: {brief.id}</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function renderBriefPdfBuffer(
  brief: BriefRecord
): Promise<Buffer> {
  return renderToBuffer(<BriefPdfDocument brief={brief} />);
}
